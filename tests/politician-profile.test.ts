import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

describe("politician-profile contract tests", () => {
  beforeEach(() => {
    // Initialize the contract
    simnet.callPublicFn("politician-profile", "initialize", [], deployer);
  });

  describe("initialization", () => {
    it("initializes successfully with deployer as authorized admin", () => {
      const { result } = simnet.callReadOnlyFn(
        "politician-profile",
        "is-authorized-admin",
        [Cl.principal(deployer)],
        deployer
      );
      expect(result).toBeBool(true);
    });

    it("returns false for non-admin addresses", () => {
      const { result } = simnet.callReadOnlyFn(
        "politician-profile",
        "is-authorized-admin",
        [Cl.principal(wallet1)],
        wallet1
      );
      expect(result).toBeBool(false);
    });

    it("starts with zero politicians", () => {
      const { result } = simnet.callReadOnlyFn(
        "politician-profile",
        "get-total-politicians",
        [],
        deployer
      );
      expect(result).toBeUint(0);
    });

    it("starts with zero sessions", () => {
      const { result } = simnet.callReadOnlyFn(
        "politician-profile",
        "get-total-sessions",
        [],
        deployer
      );
      expect(result).toBeUint(0);
    });
  });

  describe("admin management", () => {
    it("allows deployer to authorize new admins", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "set-authorized-admin",
        [Cl.principal(wallet1), Cl.bool(true)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));

      const authCheck = simnet.callReadOnlyFn(
        "politician-profile",
        "is-authorized-admin",
        [Cl.principal(wallet1)],
        deployer
      );
      expect(authCheck.result).toBeBool(true);
    });

    it("prevents non-deployer from authorizing admins", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "set-authorized-admin",
        [Cl.principal(wallet2), Cl.bool(true)],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });

    it("allows deployer to revoke admin authorization", () => {
      // First authorize
      simnet.callPublicFn(
        "politician-profile",
        "set-authorized-admin",
        [Cl.principal(wallet1), Cl.bool(true)],
        deployer
      );

      // Then revoke
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "set-authorized-admin",
        [Cl.principal(wallet1), Cl.bool(false)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));

      const authCheck = simnet.callReadOnlyFn(
        "politician-profile",
        "is-authorized-admin",
        [Cl.principal(wallet1)],
        deployer
      );
      expect(authCheck.result).toBeBool(false);
    });
  });

  describe("politician registration", () => {
    it("successfully registers a politician", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("John Smith"),
          Cl.stringAscii("Democratic"),
          Cl.stringAscii("District-1"),
          Cl.uint(1704067200), // Jan 1, 2024
          Cl.stringUtf8("john.smith@example.com"),
          Cl.stringUtf8("Experienced legislator focused on education reform"),
        ],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));

      // Verify profile was created
      const profileCheck = simnet.callReadOnlyFn(
        "politician-profile",
        "get-profile",
        [Cl.principal(wallet1)],
        deployer
      );
      expect(profileCheck.result).toBeSome(
        Cl.tuple({
          name: Cl.stringUtf8("John Smith"),
          party: Cl.stringAscii("Democratic"),
          district: Cl.stringAscii("District-1"),
          "start-date": Cl.uint(1704067200),
          "end-date": Cl.uint(0),
          "contact-info": Cl.stringUtf8("john.smith@example.com"),
          bio: Cl.stringUtf8("Experienced legislator focused on education reform"),
          "is-active": Cl.bool(true),
          "registration-block": Cl.uint(simnet.blockHeight),
        })
      );
    });

    it("rejects registration with empty name", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8(""),
          Cl.stringAscii("Democratic"),
          Cl.stringAscii("District-1"),
          Cl.uint(1704067200),
          Cl.stringUtf8("contact@example.com"),
          Cl.stringUtf8("Bio"),
        ],
        deployer
      );
      expect(result).toBeErr(Cl.uint(203)); // ERR-INVALID-NAME
    });

    it("rejects registration with empty party", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("John Smith"),
          Cl.stringAscii(""),
          Cl.stringAscii("District-1"),
          Cl.uint(1704067200),
          Cl.stringUtf8("contact@example.com"),
          Cl.stringUtf8("Bio"),
        ],
        deployer
      );
      expect(result).toBeErr(Cl.uint(204)); // ERR-INVALID-PARTY
    });

    it("rejects registration with empty district", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("John Smith"),
          Cl.stringAscii("Democratic"),
          Cl.stringAscii(""),
          Cl.uint(1704067200),
          Cl.stringUtf8("contact@example.com"),
          Cl.stringUtf8("Bio"),
        ],
        deployer
      );
      expect(result).toBeErr(Cl.uint(205)); // ERR-INVALID-DISTRICT
    });

    it("rejects duplicate registration", () => {
      // First registration
      simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("John Smith"),
          Cl.stringAscii("Democratic"),
          Cl.stringAscii("District-1"),
          Cl.uint(1704067200),
          Cl.stringUtf8("john.smith@example.com"),
          Cl.stringUtf8("Bio"),
        ],
        deployer
      );

      // Attempt duplicate
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("John Smith"),
          Cl.stringAscii("Republican"),
          Cl.stringAscii("District-2"),
          Cl.uint(1704067200),
          Cl.stringUtf8("john.smith@example.com"),
          Cl.stringUtf8("Bio"),
        ],
        deployer
      );
      expect(result).toBeErr(Cl.uint(202)); // ERR-PROFILE-EXISTS
    });

    it("rejects registration from unauthorized address", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("John Smith"),
          Cl.stringAscii("Democratic"),
          Cl.stringAscii("District-1"),
          Cl.uint(1704067200),
          Cl.stringUtf8("john.smith@example.com"),
          Cl.stringUtf8("Bio"),
        ],
        wallet2 // Unauthorized
      );
      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });

    it("increments politician counter", () => {
      // Register two politicians
      simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("John Smith"),
          Cl.stringAscii("Democratic"),
          Cl.stringAscii("District-1"),
          Cl.uint(1704067200),
          Cl.stringUtf8("john.smith@example.com"),
          Cl.stringUtf8("Bio"),
        ],
        deployer
      );

      simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet2),
          Cl.stringUtf8("Jane Doe"),
          Cl.stringAscii("Republican"),
          Cl.stringAscii("District-2"),
          Cl.uint(1704067200),
          Cl.stringUtf8("jane.doe@example.com"),
          Cl.stringUtf8("Bio"),
        ],
        deployer
      );

      const { result } = simnet.callReadOnlyFn(
        "politician-profile",
        "get-total-politicians",
        [],
        deployer
      );
      expect(result).toBeUint(2);
    });

    it("indexes politicians by party", () => {
      // Register two politicians from same party
      simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("John Smith"),
          Cl.stringAscii("Democratic"),
          Cl.stringAscii("District-1"),
          Cl.uint(1704067200),
          Cl.stringUtf8("john.smith@example.com"),
          Cl.stringUtf8("Bio"),
        ],
        deployer
      );

      simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet2),
          Cl.stringUtf8("Jane Doe"),
          Cl.stringAscii("Democratic"),
          Cl.stringAscii("District-2"),
          Cl.uint(1704067200),
          Cl.stringUtf8("jane.doe@example.com"),
          Cl.stringUtf8("Bio"),
        ],
        deployer
      );

      const { result } = simnet.callReadOnlyFn(
        "politician-profile",
        "get-party-members",
        [Cl.stringAscii("Democratic")],
        deployer
      );

      expect(result).toBeSome(
        Cl.list([Cl.principal(wallet1), Cl.principal(wallet2)])
      );
    });

    it("indexes politicians by district", () => {
      simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("John Smith"),
          Cl.stringAscii("Democratic"),
          Cl.stringAscii("District-1"),
          Cl.uint(1704067200),
          Cl.stringUtf8("john.smith@example.com"),
          Cl.stringUtf8("Bio"),
        ],
        deployer
      );

      const { result } = simnet.callReadOnlyFn(
        "politician-profile",
        "get-district-representatives",
        [Cl.stringAscii("District-1")],
        deployer
      );

      expect(result).toBeSome(Cl.list([Cl.principal(wallet1)]));
    });

    it("initializes voting statistics for new politician", () => {
      simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("John Smith"),
          Cl.stringAscii("Democratic"),
          Cl.stringAscii("District-1"),
          Cl.uint(1704067200),
          Cl.stringUtf8("john.smith@example.com"),
          Cl.stringUtf8("Bio"),
        ],
        deployer
      );

      const { result } = simnet.callReadOnlyFn(
        "politician-profile",
        "get-voting-statistics",
        [Cl.principal(wallet1)],
        deployer
      );

      expect(result).toBeSome(
        Cl.tuple({
          "total-votes": Cl.uint(0),
          "yes-votes": Cl.uint(0),
          "no-votes": Cl.uint(0),
          "abstain-votes": Cl.uint(0),
          "bills-sponsored": Cl.uint(0),
          "bills-co-sponsored": Cl.uint(0),
          "last-vote-timestamp": Cl.uint(0),
        })
      );
    });
  });

  describe("profile updates", () => {
    beforeEach(() => {
      // Register a politician
      simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("John Smith"),
          Cl.stringAscii("Democratic"),
          Cl.stringAscii("District-1"),
          Cl.uint(1704067200),
          Cl.stringUtf8("john.smith@example.com"),
          Cl.stringUtf8("Original bio"),
        ],
        deployer
      );
    });

    it("allows admin to update profile", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "update-politician-profile",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("newemail@example.com"),
          Cl.stringUtf8("Updated biography"),
        ],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));

      const profileCheck = simnet.callReadOnlyFn(
        "politician-profile",
        "get-profile",
        [Cl.principal(wallet1)],
        deployer
      );

      const profile = profileCheck.result;
      expect(profile).toBeSome(
        Cl.tuple({
          name: Cl.stringUtf8("John Smith"),
          party: Cl.stringAscii("Democratic"),
          district: Cl.stringAscii("District-1"),
          "start-date": Cl.uint(1704067200),
          "end-date": Cl.uint(0),
          "contact-info": Cl.stringUtf8("newemail@example.com"),
          bio: Cl.stringUtf8("Updated biography"),
          "is-active": Cl.bool(true),
          "registration-block": Cl.uint(simnet.blockHeight - 1),
        })
      );
    });

    it("allows politician to update their own profile", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "update-politician-profile",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("self-updated@example.com"),
          Cl.stringUtf8("Self-updated bio"),
        ],
        wallet1 // Politician updating themselves
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("rejects update for non-existent profile", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "update-politician-profile",
        [
          Cl.principal(wallet2), // Not registered
          Cl.stringUtf8("email@example.com"),
          Cl.stringUtf8("Bio"),
        ],
        deployer
      );
      expect(result).toBeErr(Cl.uint(201)); // ERR-PROFILE-NOT-FOUND
    });

    it("rejects update from unauthorized address", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "update-politician-profile",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("hacker@example.com"),
          Cl.stringUtf8("Hacked bio"),
        ],
        wallet2 // Neither admin nor the politician
      );
      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });
  });

  describe("profile deactivation", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("John Smith"),
          Cl.stringAscii("Democratic"),
          Cl.stringAscii("District-1"),
          Cl.uint(1704067200),
          Cl.stringUtf8("john.smith@example.com"),
          Cl.stringUtf8("Bio"),
        ],
        deployer
      );
    });

    it("allows admin to deactivate politician", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "deactivate-politician",
        [Cl.principal(wallet1), Cl.uint(1735689600)], // Dec 31, 2024
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));

      const activeCheck = simnet.callReadOnlyFn(
        "politician-profile",
        "is-profile-active",
        [Cl.principal(wallet1)],
        deployer
      );
      expect(activeCheck.result).toBeBool(false);
    });

    it("rejects deactivation with invalid end date", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "deactivate-politician",
        [Cl.principal(wallet1), Cl.uint(1600000000)], // Before start date
        deployer
      );
      expect(result).toBeErr(Cl.uint(206)); // ERR-INVALID-DATES
    });

    it("rejects deactivation from unauthorized address", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "deactivate-politician",
        [Cl.principal(wallet1), Cl.uint(1735689600)],
        wallet2
      );
      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });
  });

  describe("legislative sessions", () => {
    it("allows admin to create legislative session", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "create-legislative-session",
        [
          Cl.stringAscii("SESSION-2025-Q1"),
          Cl.uint(1704067200),
          Cl.uint(1711929600),
          Cl.stringUtf8("First quarter 2025 legislative session"),
        ],
        deployer
      );
      expect(result).toBeOk(Cl.uint(1));

      const sessionCheck = simnet.callReadOnlyFn(
        "politician-profile",
        "get-legislative-session",
        [Cl.uint(1)],
        deployer
      );

      expect(sessionCheck.result).toBeSome(
        Cl.tuple({
          "session-id": Cl.stringAscii("SESSION-2025-Q1"),
          "start-date": Cl.uint(1704067200),
          "end-date": Cl.uint(1711929600),
          description: Cl.stringUtf8("First quarter 2025 legislative session"),
          "is-active": Cl.bool(true),
        })
      );
    });

    it("rejects session with invalid dates", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "create-legislative-session",
        [
          Cl.stringAscii("SESSION-INVALID"),
          Cl.uint(1711929600),
          Cl.uint(1704067200), // End before start
          Cl.stringUtf8("Invalid session"),
        ],
        deployer
      );
      expect(result).toBeErr(Cl.uint(206)); // ERR-INVALID-DATES
    });

    it("rejects session creation from unauthorized address", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "create-legislative-session",
        [
          Cl.stringAscii("SESSION-2025-Q2"),
          Cl.uint(1704067200),
          Cl.uint(1711929600),
          Cl.stringUtf8("Second quarter 2025"),
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });

    it("increments session counter", () => {
      simnet.callPublicFn(
        "politician-profile",
        "create-legislative-session",
        [
          Cl.stringAscii("SESSION-2025-Q1"),
          Cl.uint(1704067200),
          Cl.uint(1711929600),
          Cl.stringUtf8("First quarter"),
        ],
        deployer
      );

      simnet.callPublicFn(
        "politician-profile",
        "create-legislative-session",
        [
          Cl.stringAscii("SESSION-2025-Q2"),
          Cl.uint(1712016000),
          Cl.uint(1719878400),
          Cl.stringUtf8("Second quarter"),
        ],
        deployer
      );

      const { result } = simnet.callReadOnlyFn(
        "politician-profile",
        "get-total-sessions",
        [],
        deployer
      );
      expect(result).toBeUint(2);
    });
  });

  describe("voting statistics updates", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "politician-profile",
        "register-politician",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("John Smith"),
          Cl.stringAscii("Democratic"),
          Cl.stringAscii("District-1"),
          Cl.uint(1704067200),
          Cl.stringUtf8("john.smith@example.com"),
          Cl.stringUtf8("Bio"),
        ],
        deployer
      );
    });

    it("updates statistics for YES vote", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "update-voting-statistics",
        [Cl.principal(wallet1), Cl.uint(1), Cl.uint(1704067200)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));

      const statsCheck = simnet.callReadOnlyFn(
        "politician-profile",
        "get-voting-statistics",
        [Cl.principal(wallet1)],
        deployer
      );

      expect(statsCheck.result).toBeSome(
        Cl.tuple({
          "total-votes": Cl.uint(1),
          "yes-votes": Cl.uint(1),
          "no-votes": Cl.uint(0),
          "abstain-votes": Cl.uint(0),
          "bills-sponsored": Cl.uint(0),
          "bills-co-sponsored": Cl.uint(0),
          "last-vote-timestamp": Cl.uint(1704067200),
        })
      );
    });

    it("updates statistics for NO vote", () => {
      simnet.callPublicFn(
        "politician-profile",
        "update-voting-statistics",
        [Cl.principal(wallet1), Cl.uint(2), Cl.uint(1704153600)],
        deployer
      );

      const statsCheck = simnet.callReadOnlyFn(
        "politician-profile",
        "get-voting-statistics",
        [Cl.principal(wallet1)],
        deployer
      );

      expect(statsCheck.result).toBeSome(
        Cl.tuple({
          "total-votes": Cl.uint(1),
          "yes-votes": Cl.uint(0),
          "no-votes": Cl.uint(1),
          "abstain-votes": Cl.uint(0),
          "bills-sponsored": Cl.uint(0),
          "bills-co-sponsored": Cl.uint(0),
          "last-vote-timestamp": Cl.uint(1704153600),
        })
      );
    });

    it("updates statistics for ABSTAIN vote", () => {
      simnet.callPublicFn(
        "politician-profile",
        "update-voting-statistics",
        [Cl.principal(wallet1), Cl.uint(3), Cl.uint(1704240000)],
        deployer
      );

      const statsCheck = simnet.callReadOnlyFn(
        "politician-profile",
        "get-voting-statistics",
        [Cl.principal(wallet1)],
        deployer
      );

      expect(statsCheck.result).toBeSome(
        Cl.tuple({
          "total-votes": Cl.uint(1),
          "yes-votes": Cl.uint(0),
          "no-votes": Cl.uint(0),
          "abstain-votes": Cl.uint(1),
          "bills-sponsored": Cl.uint(0),
          "bills-co-sponsored": Cl.uint(0),
          "last-vote-timestamp": Cl.uint(1704240000),
        })
      );
    });

    it("accumulates multiple votes", () => {
      simnet.callPublicFn(
        "politician-profile",
        "update-voting-statistics",
        [Cl.principal(wallet1), Cl.uint(1), Cl.uint(1704067200)],
        deployer
      );

      simnet.callPublicFn(
        "politician-profile",
        "update-voting-statistics",
        [Cl.principal(wallet1), Cl.uint(2), Cl.uint(1704153600)],
        deployer
      );

      simnet.callPublicFn(
        "politician-profile",
        "update-voting-statistics",
        [Cl.principal(wallet1), Cl.uint(1), Cl.uint(1704240000)],
        deployer
      );

      const statsCheck = simnet.callReadOnlyFn(
        "politician-profile",
        "get-voting-statistics",
        [Cl.principal(wallet1)],
        deployer
      );

      expect(statsCheck.result).toBeSome(
        Cl.tuple({
          "total-votes": Cl.uint(3),
          "yes-votes": Cl.uint(2),
          "no-votes": Cl.uint(1),
          "abstain-votes": Cl.uint(0),
          "bills-sponsored": Cl.uint(0),
          "bills-co-sponsored": Cl.uint(0),
          "last-vote-timestamp": Cl.uint(1704240000),
        })
      );
    });

    it("rejects statistics update for non-existent politician", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "update-voting-statistics",
        [Cl.principal(wallet2), Cl.uint(1), Cl.uint(1704067200)],
        deployer
      );
      expect(result).toBeErr(Cl.uint(201)); // ERR-PROFILE-NOT-FOUND
    });

    it("rejects statistics update from unauthorized address", () => {
      const { result } = simnet.callPublicFn(
        "politician-profile",
        "update-voting-statistics",
        [Cl.principal(wallet1), Cl.uint(1), Cl.uint(1704067200)],
        wallet2
      );
      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });
  });

  describe("read-only functions", () => {
    it("returns none for non-existent profile", () => {
      const { result } = simnet.callReadOnlyFn(
        "politician-profile",
        "get-profile",
        [Cl.principal(wallet1)],
        deployer
      );
      expect(result).toBeNone();
    });

    it("returns none for party with no members", () => {
      const { result } = simnet.callReadOnlyFn(
        "politician-profile",
        "get-party-members",
        [Cl.stringAscii("Independent")],
        deployer
      );
      expect(result).toBeNone();
    });

    it("returns none for district with no representatives", () => {
      const { result } = simnet.callReadOnlyFn(
        "politician-profile",
        "get-district-representatives",
        [Cl.stringAscii("District-99")],
        deployer
      );
      expect(result).toBeNone();
    });

    it("returns false for non-existent profile active check", () => {
      const { result } = simnet.callReadOnlyFn(
        "politician-profile",
        "is-profile-active",
        [Cl.principal(wallet3)],
        deployer
      );
      expect(result).toBeBool(false);
    });
  });
});
