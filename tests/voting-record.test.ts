import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

describe("voting-record contract tests", () => {
  beforeEach(() => {
    // Initialize the contract
    simnet.callPublicFn("voting-record", "initialize", [], deployer);
  });

  describe("initialization", () => {
    it("initializes successfully with deployer as authorized", () => {
      const { result } = simnet.callReadOnlyFn(
        "voting-record",
        "is-authorized",
        [Cl.principal(deployer)],
        deployer
      );
      expect(result).toBeBool(true);
    });

    it("returns false for unauthorized addresses", () => {
      const { result } = simnet.callReadOnlyFn(
        "voting-record",
        "is-authorized",
        [Cl.principal(wallet1)],
        wallet1
      );
      expect(result).toBeBool(false);
    });

    it("starts with zero votes", () => {
      const { result } = simnet.callReadOnlyFn(
        "voting-record",
        "get-total-vote-count",
        [],
        deployer
      );
      expect(result).toBeUint(0);
    });
  });

  describe("authorization management", () => {
    it("allows deployer to authorize new submitters", () => {
      const { result } = simnet.callPublicFn(
        "voting-record",
        "set-authorized-submitter",
        [Cl.principal(wallet1), Cl.bool(true)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));

      const authCheck = simnet.callReadOnlyFn(
        "voting-record",
        "is-authorized",
        [Cl.principal(wallet1)],
        deployer
      );
      expect(authCheck.result).toBeBool(true);
    });

    it("prevents non-deployer from authorizing submitters", () => {
      const { result } = simnet.callPublicFn(
        "voting-record",
        "set-authorized-submitter",
        [Cl.principal(wallet2), Cl.bool(true)],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(100)); // ERR-NOT-AUTHORIZED
    });

    it("allows deployer to revoke authorization", () => {
      // First authorize
      simnet.callPublicFn(
        "voting-record",
        "set-authorized-submitter",
        [Cl.principal(wallet1), Cl.bool(true)],
        deployer
      );

      // Then revoke
      const { result } = simnet.callPublicFn(
        "voting-record",
        "set-authorized-submitter",
        [Cl.principal(wallet1), Cl.bool(false)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));

      const authCheck = simnet.callReadOnlyFn(
        "voting-record",
        "is-authorized",
        [Cl.principal(wallet1)],
        deployer
      );
      expect(authCheck.result).toBeBool(false);
    });
  });

  describe("vote submission", () => {
    beforeEach(() => {
      // Authorize wallet1 for testing
      simnet.callPublicFn(
        "voting-record",
        "set-authorized-submitter",
        [Cl.principal(wallet1), Cl.bool(true)],
        deployer
      );
    });

    it("successfully submits a YES vote", () => {
      const { result } = simnet.callPublicFn(
        "voting-record",
        "submit-vote",
        [
          Cl.principal(wallet2),
          Cl.stringAscii("BILL-2025-001"),
          Cl.uint(1), // VOTE-YES
          Cl.stringAscii("SESSION-2025-Q1"),
        ],
        wallet1
      );
      expect(result).toBeOk(Cl.uint(1));

      // Verify vote was recorded
      const voteCheck = simnet.callReadOnlyFn(
        "voting-record",
        "get-vote",
        [Cl.principal(wallet2), Cl.uint(1)],
        deployer
      );
      expect(voteCheck.result).toBeSome(
        Cl.tuple({
          "bill-id": Cl.stringAscii("BILL-2025-001"),
          "vote-type": Cl.uint(1),
          timestamp: Cl.uint(simnet.blockHeight),
          verified: Cl.bool(true),
          "block-height": Cl.uint(simnet.blockHeight),
          "session-id": Cl.stringAscii("SESSION-2025-Q1"),
        })
      );
    });

    it("successfully submits a NO vote", () => {
      const { result } = simnet.callPublicFn(
        "voting-record",
        "submit-vote",
        [
          Cl.principal(wallet2),
          Cl.stringAscii("BILL-2025-002"),
          Cl.uint(2), // VOTE-NO
          Cl.stringAscii("SESSION-2025-Q1"),
        ],
        wallet1
      );
      expect(result).toBeOk(Cl.uint(1));
    });

    it("successfully submits an ABSTAIN vote", () => {
      const { result } = simnet.callPublicFn(
        "voting-record",
        "submit-vote",
        [
          Cl.principal(wallet2),
          Cl.stringAscii("BILL-2025-003"),
          Cl.uint(3), // VOTE-ABSTAIN
          Cl.stringAscii("SESSION-2025-Q1"),
        ],
        wallet1
      );
      expect(result).toBeOk(Cl.uint(1));
    });

    it("rejects vote with invalid vote type", () => {
      const { result } = simnet.callPublicFn(
        "voting-record",
        "submit-vote",
        [
          Cl.principal(wallet2),
          Cl.stringAscii("BILL-2025-004"),
          Cl.uint(99), // Invalid vote type
          Cl.stringAscii("SESSION-2025-Q1"),
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(102)); // ERR-INVALID-VOTE-TYPE
    });

    it("rejects vote with empty bill-id", () => {
      const { result } = simnet.callPublicFn(
        "voting-record",
        "submit-vote",
        [
          Cl.principal(wallet2),
          Cl.stringAscii(""),
          Cl.uint(1),
          Cl.stringAscii("SESSION-2025-Q1"),
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(104)); // ERR-INVALID-BILL-ID
    });

    it("rejects vote from unauthorized submitter", () => {
      const { result } = simnet.callPublicFn(
        "voting-record",
        "submit-vote",
        [
          Cl.principal(wallet2),
          Cl.stringAscii("BILL-2025-005"),
          Cl.uint(1),
          Cl.stringAscii("SESSION-2025-Q1"),
        ],
        wallet3 // Unauthorized
      );
      expect(result).toBeErr(Cl.uint(100)); // ERR-NOT-AUTHORIZED
    });

    it("increments vote counter correctly", () => {
      // Submit first vote
      simnet.callPublicFn(
        "voting-record",
        "submit-vote",
        [
          Cl.principal(wallet2),
          Cl.stringAscii("BILL-2025-006"),
          Cl.uint(1),
          Cl.stringAscii("SESSION-2025-Q1"),
        ],
        wallet1
      );

      // Submit second vote
      simnet.callPublicFn(
        "voting-record",
        "submit-vote",
        [
          Cl.principal(wallet3),
          Cl.stringAscii("BILL-2025-006"),
          Cl.uint(2),
          Cl.stringAscii("SESSION-2025-Q1"),
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "voting-record",
        "get-total-vote-count",
        [],
        deployer
      );
      expect(result).toBeUint(2);
    });

    it("tracks politician vote count", () => {
      // Submit two votes for wallet2
      simnet.callPublicFn(
        "voting-record",
        "submit-vote",
        [
          Cl.principal(wallet2),
          Cl.stringAscii("BILL-2025-007"),
          Cl.uint(1),
          Cl.stringAscii("SESSION-2025-Q1"),
        ],
        wallet1
      );

      simnet.callPublicFn(
        "voting-record",
        "submit-vote",
        [
          Cl.principal(wallet2),
          Cl.stringAscii("BILL-2025-008"),
          Cl.uint(2),
          Cl.stringAscii("SESSION-2025-Q1"),
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "voting-record",
        "get-politician-vote-count",
        [Cl.principal(wallet2)],
        deployer
      );
      expect(result).toBeUint(2);
    });

    it("indexes votes by bill-id", () => {
      const billId = "BILL-2025-009";

      // Submit votes from two politicians on the same bill
      simnet.callPublicFn(
        "voting-record",
        "submit-vote",
        [
          Cl.principal(wallet2),
          Cl.stringAscii(billId),
          Cl.uint(1),
          Cl.stringAscii("SESSION-2025-Q1"),
        ],
        wallet1
      );

      simnet.callPublicFn(
        "voting-record",
        "submit-vote",
        [
          Cl.principal(wallet3),
          Cl.stringAscii(billId),
          Cl.uint(2),
          Cl.stringAscii("SESSION-2025-Q1"),
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "voting-record",
        "get-bill-votes",
        [Cl.stringAscii(billId)],
        deployer
      );

      expect(result).toBeSome(
        Cl.list([
          Cl.tuple({
            "politician-id": Cl.principal(wallet2),
            "vote-id": Cl.uint(1),
          }),
          Cl.tuple({
            "politician-id": Cl.principal(wallet3),
            "vote-id": Cl.uint(2),
          }),
        ])
      );
    });
  });

  describe("vote signatures", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "voting-record",
        "set-authorized-submitter",
        [Cl.principal(wallet1), Cl.bool(true)],
        deployer
      );

      // Submit a vote
      simnet.callPublicFn(
        "voting-record",
        "submit-vote",
        [
          Cl.principal(wallet2),
          Cl.stringAscii("BILL-2025-010"),
          Cl.uint(1),
          Cl.stringAscii("SESSION-2025-Q1"),
        ],
        wallet1
      );
    });

    it("allows adding signature to existing vote", () => {
      const mockSignature = new Uint8Array(65).fill(0xaa);
      
      const { result } = simnet.callPublicFn(
        "voting-record",
        "add-vote-signature",
        [
          Cl.principal(wallet2),
          Cl.uint(1),
          Cl.buffer(mockSignature),
        ],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));

      const sigCheck = simnet.callReadOnlyFn(
        "voting-record",
        "get-vote-signature",
        [Cl.principal(wallet2), Cl.uint(1)],
        deployer
      );
      expect(sigCheck.result).toBeSome(Cl.buffer(mockSignature));
    });

    it("rejects signature for non-existent vote", () => {
      const mockSignature = new Uint8Array(65).fill(0xbb);
      
      const { result } = simnet.callPublicFn(
        "voting-record",
        "add-vote-signature",
        [
          Cl.principal(wallet2),
          Cl.uint(999), // Non-existent vote
          Cl.buffer(mockSignature),
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(101)); // ERR-VOTE-NOT-FOUND
    });

    it("rejects signature from unauthorized submitter", () => {
      const mockSignature = new Uint8Array(65).fill(0xcc);
      
      const { result } = simnet.callPublicFn(
        "voting-record",
        "add-vote-signature",
        [
          Cl.principal(wallet2),
          Cl.uint(1),
          Cl.buffer(mockSignature),
        ],
        wallet3 // Unauthorized
      );
      expect(result).toBeErr(Cl.uint(100)); // ERR-NOT-AUTHORIZED
    });
  });

  describe("read-only functions", () => {
    it("returns none for non-existent vote", () => {
      const { result } = simnet.callReadOnlyFn(
        "voting-record",
        "get-vote",
        [Cl.principal(wallet2), Cl.uint(999)],
        deployer
      );
      expect(result).toBeNone();
    });

    it("returns none for bills with no votes", () => {
      const { result } = simnet.callReadOnlyFn(
        "voting-record",
        "get-bill-votes",
        [Cl.stringAscii("BILL-NONEXISTENT")],
        deployer
      );
      expect(result).toBeNone();
    });

    it("returns zero for politician with no votes", () => {
      const { result } = simnet.callReadOnlyFn(
        "voting-record",
        "get-politician-vote-count",
        [Cl.principal(wallet3)],
        deployer
      );
      expect(result).toBeUint(0);
    });

    it("converts vote types to strings correctly", () => {
      const yesResult = simnet.callReadOnlyFn(
        "voting-record",
        "get-vote-type-string",
        [Cl.uint(1)],
        deployer
      );
      expect(yesResult.result).toBeAscii("YES");

      const noResult = simnet.callReadOnlyFn(
        "voting-record",
        "get-vote-type-string",
        [Cl.uint(2)],
        deployer
      );
      expect(noResult.result).toBeAscii("NO");

      const abstainResult = simnet.callReadOnlyFn(
        "voting-record",
        "get-vote-type-string",
        [Cl.uint(3)],
        deployer
      );
      expect(abstainResult.result).toBeAscii("ABSTAIN");

      const unknownResult = simnet.callReadOnlyFn(
        "voting-record",
        "get-vote-type-string",
        [Cl.uint(99)],
        deployer
      );
      expect(unknownResult.result).toBeAscii("UNKNOWN");
    });
  });
});
