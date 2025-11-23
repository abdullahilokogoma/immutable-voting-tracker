;; title: politician-profile
;; version: 1.0.0
;; summary: Politician profile management and legislative history tracking
;; description: This contract manages politician profiles, tracks their legislative sessions,
;;              and aggregates voting statistics. It provides comprehensive metadata about
;;              elected officials and their performance metrics.

;; traits
;;

;; token definitions
;;

;; constants
;;

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u200))
(define-constant ERR-PROFILE-NOT-FOUND (err u201))
(define-constant ERR-PROFILE-EXISTS (err u202))
(define-constant ERR-INVALID-NAME (err u203))
(define-constant ERR-INVALID-PARTY (err u204))
(define-constant ERR-INVALID-DISTRICT (err u205))
(define-constant ERR-INVALID-DATES (err u206))
(define-constant ERR-PROFILE-INACTIVE (err u207))
(define-constant ERR-SESSION-NOT-FOUND (err u208))

;; Maximum string lengths
(define-constant MAX-NAME-LENGTH u100)
(define-constant MAX-PARTY-LENGTH u50)
(define-constant MAX-DISTRICT-LENGTH u50)
(define-constant MAX-CONTACT-LENGTH u200)
(define-constant MAX-BIO-LENGTH u1000)

;; Contract owner
(define-constant CONTRACT-OWNER tx-sender)

;; data vars
;;

;; Total number of registered politicians
(define-data-var politician-counter uint u0)

;; Total number of legislative sessions
(define-data-var session-counter uint u0)

;; Administrative addresses authorized to manage profiles
(define-map authorized-admins principal bool)

;; data maps
;;

;; Main politician profile storage
(define-map politician-profiles
  principal
  {
    name: (string-utf8 100),
    party: (string-ascii 50),
    district: (string-ascii 50),
    start-date: uint,
    end-date: uint,
    contact-info: (string-utf8 200),
    bio: (string-utf8 1000),
    is-active: bool,
    registration-block: uint
  }
)

;; Legislative session tracking
(define-map legislative-sessions
  uint
  {
    session-id: (string-ascii 50),
    start-date: uint,
    end-date: uint,
    description: (string-utf8 200),
    is-active: bool
  }
)

;; Track which sessions a politician participated in
(define-map politician-sessions
  { politician-id: principal, session-num: uint }
  {
    session-id: (string-ascii 50),
    votes-cast: uint,
    bills-sponsored: uint,
    attendance-rate: uint
  }
)

;; Voting statistics aggregation per politician
(define-map voting-statistics
  principal
  {
    total-votes: uint,
    yes-votes: uint,
    no-votes: uint,
    abstain-votes: uint,
    bills-sponsored: uint,
    bills-co-sponsored: uint,
    last-vote-timestamp: uint
  }
)

;; Index for party lookups
(define-map party-members
  (string-ascii 50)
  (list 200 principal)
)

;; Index for district lookups
(define-map district-representatives
  (string-ascii 50)
  (list 50 principal)
)

;; public functions
;;

;; Initialize the contract by setting the deployer as authorized admin
(define-public (initialize)
  (begin
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)
    (ok (map-set authorized-admins CONTRACT-OWNER true))
  )
)

;; Register a new politician profile
;; @param politician-id: Principal address of the politician
;; @param name: Full name of the politician
;; @param party: Political party affiliation
;; @param district: Electoral district or constituency
;; @param start-date: Unix timestamp of term start
;; @param contact-info: Contact information
;; @param bio: Biography or description
;; @returns: Response indicating success
(define-public (register-politician
  (politician-id principal)
  (name (string-utf8 100))
  (party (string-ascii 50))
  (district (string-ascii 50))
  (start-date uint)
  (contact-info (string-utf8 200))
  (bio (string-utf8 1000))
)
  (begin
    ;; Verify caller is authorized
    (asserts! (is-authorized-admin tx-sender) ERR-NOT-AUTHORIZED)
    
    ;; Validate inputs
    (asserts! (> (len name) u0) ERR-INVALID-NAME)
    (asserts! (> (len party) u0) ERR-INVALID-PARTY)
    (asserts! (> (len district) u0) ERR-INVALID-DISTRICT)
    
    ;; Check profile doesn't already exist
    (asserts! (is-none (map-get? politician-profiles politician-id)) ERR-PROFILE-EXISTS)
    
    ;; Create profile
    (map-set politician-profiles politician-id
      {
        name: name,
        party: party,
        district: district,
        start-date: start-date,
        end-date: u0,
        contact-info: contact-info,
        bio: bio,
        is-active: true,
        registration-block: stacks-block-height
      }
    )
    
    ;; Initialize voting statistics
    (map-set voting-statistics politician-id
      {
        total-votes: u0,
        yes-votes: u0,
        no-votes: u0,
        abstain-votes: u0,
        bills-sponsored: u0,
        bills-co-sponsored: u0,
        last-vote-timestamp: u0
      }
    )
    
    ;; Add to party index
    (match (map-get? party-members party)
      existing-members
        (map-set party-members party
          (unwrap-panic (as-max-len?
            (append existing-members politician-id)
            u200)))
      (map-set party-members party (list politician-id))
    )
    
    ;; Add to district index
    (match (map-get? district-representatives district)
      existing-reps
        (map-set district-representatives district
          (unwrap-panic (as-max-len?
            (append existing-reps politician-id)
            u50)))
      (map-set district-representatives district (list politician-id))
    )
    
    ;; Increment politician counter
    (var-set politician-counter (+ (var-get politician-counter) u1))
    
    ;; Print event
    (print {
      event: "politician-registered",
      politician-id: politician-id,
      name: name,
      party: party,
      district: district,
      block-height: stacks-block-height
    })
    
    (ok true)
  )
)

;; Update politician profile information
;; @param politician-id: Principal address of the politician
;; @param contact-info: Updated contact information
;; @param bio: Updated biography
;; @returns: Response indicating success
(define-public (update-politician-profile
  (politician-id principal)
  (contact-info (string-utf8 200))
  (bio (string-utf8 1000))
)
  (let
    (
      (profile (unwrap! (map-get? politician-profiles politician-id) ERR-PROFILE-NOT-FOUND))
    )
    ;; Only authorized admins or the politician themselves can update
    (asserts! (or (is-authorized-admin tx-sender) (is-eq tx-sender politician-id))
              ERR-NOT-AUTHORIZED)
    
    ;; Update profile
    (ok (map-set politician-profiles politician-id
      (merge profile {
        contact-info: contact-info,
        bio: bio
      })
    ))
  )
)

;; Mark politician profile as inactive (end of term)
;; @param politician-id: Principal address of the politician
;; @param end-date: Unix timestamp of term end
;; @returns: Response indicating success
(define-public (deactivate-politician
  (politician-id principal)
  (end-date uint)
)
  (let
    (
      (profile (unwrap! (map-get? politician-profiles politician-id) ERR-PROFILE-NOT-FOUND))
    )
    ;; Verify caller is authorized
    (asserts! (is-authorized-admin tx-sender) ERR-NOT-AUTHORIZED)
    
    ;; Validate end date is after start date
    (asserts! (> end-date (get start-date profile)) ERR-INVALID-DATES)
    
    ;; Update profile
    (ok (map-set politician-profiles politician-id
      (merge profile {
        end-date: end-date,
        is-active: false
      })
    ))
  )
)

;; Create a new legislative session
;; @param session-id: Unique identifier for the session
;; @param start-date: Unix timestamp of session start
;; @param end-date: Unix timestamp of session end
;; @param description: Description of the legislative session
;; @returns: Response with session number
(define-public (create-legislative-session
  (session-id (string-ascii 50))
  (start-date uint)
  (end-date uint)
  (description (string-utf8 200))
)
  (let
    (
      (new-session-num (+ (var-get session-counter) u1))
    )
    ;; Verify caller is authorized
    (asserts! (is-authorized-admin tx-sender) ERR-NOT-AUTHORIZED)
    
    ;; Validate dates
    (asserts! (> end-date start-date) ERR-INVALID-DATES)
    
    ;; Create session
    (map-set legislative-sessions new-session-num
      {
        session-id: session-id,
        start-date: start-date,
        end-date: end-date,
        description: description,
        is-active: true
      }
    )
    
    ;; Update session counter
    (var-set session-counter new-session-num)
    
    ;; Print event
    (print {
      event: "session-created",
      session-num: new-session-num,
      session-id: session-id,
      start-date: start-date,
      end-date: end-date
    })
    
    (ok new-session-num)
  )
)

;; Update voting statistics for a politician
;; @param politician-id: Principal of the politician
;; @param vote-type: Type of vote (1=YES, 2=NO, 3=ABSTAIN)
;; @param timestamp: Timestamp of the vote
;; @returns: Response indicating success
(define-public (update-voting-statistics
  (politician-id principal)
  (vote-type uint)
  (timestamp uint)
)
  (let
    (
      (stats (default-to
        {
          total-votes: u0,
          yes-votes: u0,
          no-votes: u0,
          abstain-votes: u0,
          bills-sponsored: u0,
          bills-co-sponsored: u0,
          last-vote-timestamp: u0
        }
        (map-get? voting-statistics politician-id)
      ))
    )
    ;; Verify caller is authorized
    (asserts! (is-authorized-admin tx-sender) ERR-NOT-AUTHORIZED)
    
    ;; Verify politician exists
    (asserts! (is-some (map-get? politician-profiles politician-id)) ERR-PROFILE-NOT-FOUND)
    
    ;; Update statistics based on vote type
    (ok (map-set voting-statistics politician-id
      {
        total-votes: (+ (get total-votes stats) u1),
        yes-votes: (if (is-eq vote-type u1) (+ (get yes-votes stats) u1) (get yes-votes stats)),
        no-votes: (if (is-eq vote-type u2) (+ (get no-votes stats) u1) (get no-votes stats)),
        abstain-votes: (if (is-eq vote-type u3) (+ (get abstain-votes stats) u1) (get abstain-votes stats)),
        bills-sponsored: (get bills-sponsored stats),
        bills-co-sponsored: (get bills-co-sponsored stats),
        last-vote-timestamp: timestamp
      }
    ))
  )
)

;; Add or remove authorized admin
;; @param admin: Principal to authorize/deauthorize
;; @param authorized: true to authorize, false to revoke
;; @returns: Response indicating success
(define-public (set-authorized-admin (admin principal) (authorized bool))
  (begin
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)
    (ok (map-set authorized-admins admin authorized))
  )
)

;; read only functions
;;

;; Get politician profile
;; @param politician-id: Principal of the politician
;; @returns: Optional profile data
(define-read-only (get-profile (politician-id principal))
  (map-get? politician-profiles politician-id)
)

;; Get voting statistics for a politician
;; @param politician-id: Principal of the politician
;; @returns: Optional voting statistics
(define-read-only (get-voting-statistics (politician-id principal))
  (map-get? voting-statistics politician-id)
)

;; Get all politicians from a specific party
;; @param party: Political party identifier
;; @returns: Optional list of politician principals
(define-read-only (get-party-members (party (string-ascii 50)))
  (map-get? party-members party)
)

;; Get all representatives from a specific district
;; @param district: District identifier
;; @returns: Optional list of politician principals
(define-read-only (get-district-representatives (district (string-ascii 50)))
  (map-get? district-representatives district)
)

;; Get legislative session information
;; @param session-num: Session number
;; @returns: Optional session data
(define-read-only (get-legislative-session (session-num uint))
  (map-get? legislative-sessions session-num)
)

;; Get politician session participation
;; @param politician-id: Principal of the politician
;; @param session-num: Session number
;; @returns: Optional session participation data
(define-read-only (get-politician-session
  (politician-id principal)
  (session-num uint)
)
  (map-get? politician-sessions { politician-id: politician-id, session-num: session-num })
)

;; Get total number of registered politicians
;; @returns: Total politician count
(define-read-only (get-total-politicians)
  (var-get politician-counter)
)

;; Get total number of legislative sessions
;; @returns: Total session count
(define-read-only (get-total-sessions)
  (var-get session-counter)
)

;; Check if a profile is active
;; @param politician-id: Principal of the politician
;; @returns: Boolean indicating active status
(define-read-only (is-profile-active (politician-id principal))
  (match (map-get? politician-profiles politician-id)
    profile (get is-active profile)
    false
  )
)

;; Check if an address is an authorized admin
;; @param admin: Principal to check
;; @returns: Boolean indicating authorization status
(define-read-only (is-authorized-admin (admin principal))
  (default-to false (map-get? authorized-admins admin))
)

;; private functions
;;

