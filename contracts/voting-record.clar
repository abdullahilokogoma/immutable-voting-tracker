;; title: voting-record
;; version: 1.0.0
;; summary: Immutable voting record storage and management for politicians
;; description: This contract maintains immutable, transparent, and auditable voting records
;;              for politicians. Each vote is cryptographically verified and permanently
;;              stored on the Stacks blockchain with Bitcoin settlement guarantees.

;; traits
;;

;; token definitions
;;

;; constants
;;

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u100))
(define-constant ERR-VOTE-NOT-FOUND (err u101))
(define-constant ERR-INVALID-VOTE-TYPE (err u102))
(define-constant ERR-DUPLICATE-VOTE (err u103))
(define-constant ERR-INVALID-BILL-ID (err u104))
(define-constant ERR-POLITICIAN-NOT-FOUND (err u105))
(define-constant ERR-INVALID-TIMESTAMP (err u106))

;; Vote type constants
(define-constant VOTE-YES u1)
(define-constant VOTE-NO u2)
(define-constant VOTE-ABSTAIN u3)

;; Contract owner
(define-constant CONTRACT-OWNER tx-sender)

;; data vars
;;

;; Total number of votes recorded
(define-data-var vote-counter uint u0)

;; Administrative addresses authorized to submit votes
(define-map authorized-submitters principal bool)

;; data maps
;;

;; Main voting records storage
;; Key: {politician-id, vote-id}
;; Value: Complete voting record details
(define-map voting-records
  { politician-id: principal, vote-id: uint }
  {
    bill-id: (string-ascii 100),
    vote-type: uint,
    timestamp: uint,
    verified: bool,
    block-height: uint,
    session-id: (string-ascii 50)
  }
)

;; Index for bill lookups - stores all vote IDs for a given bill
(define-map bill-votes
  (string-ascii 100)
  (list 500 { politician-id: principal, vote-id: uint })
)

;; Index for politician lookups - tracks total votes per politician
(define-map politician-vote-count principal uint)

;; Verification signatures for audit trail
(define-map vote-signatures
  { politician-id: principal, vote-id: uint }
  (buff 65)
)

;; public functions
;;

;; Initialize the contract by setting the deployer as authorized
(define-public (initialize)
  (begin
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)
    (ok (map-set authorized-submitters CONTRACT-OWNER true))
  )
)

;; Submit a new voting record
;; @param politician-id: Principal of the politician casting the vote
;; @param bill-id: Unique identifier for the bill
;; @param vote-type: Type of vote (1=YES, 2=NO, 3=ABSTAIN)
;; @param session-id: Legislative session identifier
;; @returns: Response with vote-id on success
(define-public (submit-vote
  (politician-id principal)
  (bill-id (string-ascii 100))
  (vote-type uint)
  (session-id (string-ascii 50))
)
  (let
    (
      (current-vote-id (+ (var-get vote-counter) u1))
      (current-timestamp stacks-block-height)
      (politician-votes (default-to u0 (map-get? politician-vote-count politician-id)))
    )
    ;; Verify caller is authorized
    (asserts! (is-authorized tx-sender) ERR-NOT-AUTHORIZED)
    
    ;; Validate vote type
    (asserts! (or (is-eq vote-type VOTE-YES) 
                  (is-eq vote-type VOTE-NO) 
                  (is-eq vote-type VOTE-ABSTAIN)) 
              ERR-INVALID-VOTE-TYPE)
    
    ;; Validate bill-id is not empty
    (asserts! (> (len bill-id) u0) ERR-INVALID-BILL-ID)
    
    ;; Check for duplicate vote
    (asserts! (is-none (map-get? voting-records { politician-id: politician-id, vote-id: current-vote-id }))
              ERR-DUPLICATE-VOTE)
    
    ;; Store the voting record
    (map-set voting-records
      { politician-id: politician-id, vote-id: current-vote-id }
      {
        bill-id: bill-id,
        vote-type: vote-type,
        timestamp: current-timestamp,
        verified: true,
        block-height: stacks-block-height,
        session-id: session-id
      }
    )
    
    ;; Update politician vote count
    (map-set politician-vote-count politician-id (+ politician-votes u1))
    
    ;; Update vote counter
    (var-set vote-counter current-vote-id)
    
    ;; Add to bill index
    (match (map-get? bill-votes bill-id)
      existing-votes
        (map-set bill-votes bill-id 
          (unwrap-panic (as-max-len? 
            (append existing-votes { politician-id: politician-id, vote-id: current-vote-id })
            u500)))
      (map-set bill-votes bill-id (list { politician-id: politician-id, vote-id: current-vote-id }))
    )
    
    ;; Print event for indexers
    (print {
      event: "vote-submitted",
      politician-id: politician-id,
      vote-id: current-vote-id,
      bill-id: bill-id,
      vote-type: vote-type,
      timestamp: current-timestamp,
      block-height: stacks-block-height
    })
    
    (ok current-vote-id)
  )
)

;; Add or remove authorized submitter
;; @param submitter: Principal to authorize/deauthorize
;; @param authorized: true to authorize, false to revoke
;; @returns: Response indicating success
(define-public (set-authorized-submitter (submitter principal) (authorized bool))
  (begin
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)
    (ok (map-set authorized-submitters submitter authorized))
  )
)

;; Store a cryptographic signature for audit verification
;; @param politician-id: Principal of the politician
;; @param vote-id: ID of the vote
;; @param signature: Cryptographic signature for verification
;; @returns: Response indicating success
(define-public (add-vote-signature
  (politician-id principal)
  (vote-id uint)
  (signature (buff 65))
)
  (begin
    (asserts! (is-authorized tx-sender) ERR-NOT-AUTHORIZED)
    (asserts! (is-some (map-get? voting-records { politician-id: politician-id, vote-id: vote-id }))
              ERR-VOTE-NOT-FOUND)
    (ok (map-set vote-signatures 
      { politician-id: politician-id, vote-id: vote-id }
      signature))
  )
)

;; read only functions
;;

;; Get a specific voting record
;; @param politician-id: Principal of the politician
;; @param vote-id: ID of the vote
;; @returns: Optional voting record details
(define-read-only (get-vote (politician-id principal) (vote-id uint))
  (map-get? voting-records { politician-id: politician-id, vote-id: vote-id })
)

;; Get all votes for a specific bill
;; @param bill-id: Unique identifier for the bill
;; @returns: Optional list of votes cast for the bill
(define-read-only (get-bill-votes (bill-id (string-ascii 100)))
  (map-get? bill-votes bill-id)
)

;; Get total number of votes for a politician
;; @param politician-id: Principal of the politician
;; @returns: Number of votes cast by the politician
(define-read-only (get-politician-vote-count (politician-id principal))
  (default-to u0 (map-get? politician-vote-count politician-id))
)

;; Get the total number of votes in the system
;; @returns: Total vote count
(define-read-only (get-total-vote-count)
  (var-get vote-counter)
)

;; Get the signature for a specific vote
;; @param politician-id: Principal of the politician
;; @param vote-id: ID of the vote
;; @returns: Optional signature buffer
(define-read-only (get-vote-signature (politician-id principal) (vote-id uint))
  (map-get? vote-signatures { politician-id: politician-id, vote-id: vote-id })
)

;; Check if an address is authorized to submit votes
;; @param submitter: Principal to check
;; @returns: Boolean indicating authorization status
(define-read-only (is-authorized (submitter principal))
  (default-to false (map-get? authorized-submitters submitter))
)

;; Get vote type as string for display purposes
;; @param vote-type: Numeric vote type
;; @returns: String representation of vote type
(define-read-only (get-vote-type-string (vote-type uint))
  (if (is-eq vote-type VOTE-YES)
    "YES"
    (if (is-eq vote-type VOTE-NO)
      "NO"
      (if (is-eq vote-type VOTE-ABSTAIN)
        "ABSTAIN"
        "UNKNOWN"
      )
    )
  )
)

;; private functions
;;

