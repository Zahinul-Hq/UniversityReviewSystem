import { describe, expect, it } from "vitest";

import {
  assertNoInstitutionalPlusAlias,
  emailMatchesUniversityDomains,
  extractEmailDomain,
  formatAcceptedDomains,
  hasPlusAlias,
  matchUniversityByEmail,
  type UniversityDomainRecord,
} from "../src/modules/auth/edu-domain.js";

const UNIVERSITIES: UniversityDomainRecord[] = [
  {
    universityId: "uni-bracu",
    name: "BRAC University",
    shortName: "BRACU",
    eduMailDomains: ["bracu.ac.bd"],
  },
  {
    universityId: "uni-buet",
    name: "Bangladesh University of Engineering and Technology",
    shortName: "BUET",
    eduMailDomains: ["buet.ac.bd"],
  },
  {
    universityId: "uni-aiub",
    name: "American International University-Bangladesh",
    shortName: "AIUB",
    eduMailDomains: ["aiub.ac.bd", "aiub.edu"],
  },
  {
    universityId: "uni-du",
    name: "University of Dhaka",
    shortName: "DU",
    eduMailDomains: ["du.ac.bd"],
  },
];

describe("edu-domain helpers", () => {
  it("extracts lowercased domain from an email", () => {
    expect(extractEmailDomain("Alice@G.BRACU.AC.BD")).toBe("g.bracu.ac.bd");
    expect(extractEmailDomain("invalid-email")).toBe("");
  });

  it("matches exact university domains and arbitrary subdomains", () => {
    expect(emailMatchesUniversityDomains("alice@bracu.ac.bd", ["bracu.ac.bd"])).toBe(
      "bracu.ac.bd",
    );
    expect(emailMatchesUniversityDomains("alice@g.bracu.ac.bd", ["bracu.ac.bd"])).toBe(
      "bracu.ac.bd",
    );
    expect(
      emailMatchesUniversityDomains("bob@ug.cse.buet.ac.bd", ["buet.ac.bd"]),
    ).toBe("buet.ac.bd");
  });

  it("does not match lookalike suffix domains without a dot boundary", () => {
    expect(
      emailMatchesUniversityDomains("alice@fakebracu.ac.bd", ["bracu.ac.bd"]),
    ).toBeNull();
    expect(
      emailMatchesUniversityDomains("alice@mydu.ac.bd", ["du.ac.bd"]),
    ).toBeNull();
  });

  it("matches any configured domain on multi-domain universities", () => {
    expect(
      matchUniversityByEmail("student@student.aiub.edu", UNIVERSITIES),
    ).toEqual({
      universityId: "uni-aiub",
      universityName: "American International University-Bangladesh",
      universityShortName: "AIUB",
      matchedDomain: "aiub.edu",
    });

    expect(
      matchUniversityByEmail("student@gmail.com", UNIVERSITIES),
    ).toBeNull();
  });

  it("prefers the most specific matching domain if domains overlap", () => {
    const overlapping: UniversityDomainRecord[] = [
      {
        universityId: "uni-root",
        name: "Root University",
        shortName: "RU",
        eduMailDomains: ["ac.bd"],
      },
      {
        universityId: "uni-specific",
        name: "Specific University",
        shortName: "SU",
        eduMailDomains: ["specific.ac.bd"],
      },
    ];

    expect(
      matchUniversityByEmail("alice@g.specific.ac.bd", overlapping)?.universityId,
    ).toBe("uni-specific");
  });

  it("detects and blocks '+' subaddress aliases on institutional emails", () => {
    expect(hasPlusAlias("alice+1@g.bracu.ac.bd")).toBe(true);
    expect(hasPlusAlias("alice.smith@g.bracu.ac.bd")).toBe(false);

    expect(() =>
      assertNoInstitutionalPlusAlias("alice+2@g.bracu.ac.bd"),
    ).toThrow(/cannot include '\+' aliases/i);
    expect(() =>
      assertNoInstitutionalPlusAlias("alice.smith@g.bracu.ac.bd"),
    ).not.toThrow();
  });

  it("formats accepted domains cleanly for user-facing messages", () => {
    expect(formatAcceptedDomains([])).toBe("");
    expect(formatAcceptedDomains(["bracu.ac.bd"])).toBe("@bracu.ac.bd");
    expect(formatAcceptedDomains(["aiub.ac.bd", "aiub.edu"])).toBe(
      "@aiub.ac.bd or @aiub.edu",
    );
    expect(formatAcceptedDomains(["a.edu", "b.edu", "c.edu"])).toBe(
      "@a.edu, @b.edu, or @c.edu",
    );
  });
});
