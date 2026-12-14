import { describe, expect, it } from "vitest";
import { matchBankLine } from "./match.js";

describe("matchBankLine", () => {
  it("case 1: exact match", () => {
    const line = { date: "2026-12-10", amount: 425000, direction: "DR", currency: "USD", payee: "METRO FLOUR SUPPLY" };
    const transactions = [
      { id: "T-101", date: "2026-12-10", amount: 425000, direction: "DR", currency: "USD", payee: "Metro Flour Supply" },
    ];
    expect(matchBankLine(line, transactions)).toEqual({ status: "matched", transactionIds: ["T-101"] });
  });

  it("case 2: match within 2 days", () => {
    const line = {
      date: "2026-12-12",
      amount: 180000,
      direction: "DR",
      currency: "USD",
      payee: "SUNRISE PACKAGING",
    };

    const transactions = [
      {
        id: "T-102",
        date: "2026-12-10",
        amount: 180000,
        direction: "DR",
        currency: "USD",
        payee: "Sunrise Packaging",
      },
    ];

    expect(matchBankLine(line, transactions)).toEqual({
      status: "matched",
      transactionIds: ["T-102"],
    });
  });

  it("case 3: no matching transaction", () => {
    const line = {
      date: "2026-12-14",
      amount: 95000,
      direction: "DR",
      currency: "USD",
      payee: "CITY POWER CO",
    };

    const transactions = [
      {
        id: "T-103",
        date: "2026-12-13",
        amount: 60000,
        direction: "DR",
        currency: "USD",
        payee: "Metro Flour Supply",
      },
    ];

    expect(matchBankLine(line, transactions)).toEqual({
      status: "no_match",
      transactionIds: [],
    });
  });

  it("case 4: same payee but different amount", () => {
    const line = {
      date: "2026-12-15",
      amount: 310000,
      direction: "DR",
      currency: "USD",
      payee: "SUNRISE PACKAGING",
    };

    const transactions = [
      {
        id: "T-104",
        date: "2026-12-14",
        amount: 290000,
        direction: "DR",
        currency: "USD",
        payee: "Sunrise Packaging",
      },
    ];

    expect(matchBankLine(line, transactions)).toEqual({
      status: "no_match",
      transactionIds: [],
    });
  });

  it("case 5: two possible matches", () => {
    const line = {
      date: "2026-12-16",
      amount: 120000,
      direction: "DR",
      currency: "USD",
      payee: "METRO FLOUR SUPPLY",
    };

    const transactions = [
      {
        id: "T-105",
        date: "2026-12-15",
        amount: 120000,
        direction: "DR",
        currency: "USD",
        payee: "Metro Flour Supply",
      },
      {
        id: "T-106",
        date: "2026-12-17",
        amount: 120000,
        direction: "DR",
        currency: "USD",
        payee: "Metro Flour Supply",
      },
    ];

    expect(matchBankLine(line, transactions)).toEqual({
      status: "several_possible",
      transactionIds: ["T-105", "T-106"],
    });
  });

  it("case 6: reference identifies the correct transaction", () => {
    const line = {
      date: "2026-12-18",
      amount: 250000,
      direction: "DR",
      currency: "USD",
      payee: "SUNRISE PACKAGING",
      reference: "INV-2041",
    };

    const transactions = [
      {
        id: "T-107",
        date: "2026-12-17",
        amount: 250000,
        direction: "DR",
        currency: "USD",
        payee: "Sunrise Packaging",
        reference: "inv-2041",
      },
      {
        id: "T-108",
        date: "2026-12-19",
        amount: 250000,
        direction: "DR",
        currency: "USD",
        payee: "Sunrise Packaging",
      },
    ];

    expect(matchBankLine(line, transactions)).toEqual({
      status: "matched",
      transactionIds: ["T-107"],
    });
  });

  it("case 7: refund (CR) must not match a payment (DR)", () => {
    const line = {
      date: "2026-12-20",
      amount: 150000,
      direction: "CR",
      currency: "USD",
      payee: "METRO FLOUR SUPPLY",
    };

    const transactions = [
      {
        id: "T-109",
        date: "2026-12-20",
        amount: 150000,
        direction: "DR",
        currency: "USD",
        payee: "Metro Flour Supply",
      },
    ];

    expect(matchBankLine(line, transactions)).toEqual({
      status: "no_match",
      transactionIds: [],
    });
  });

  it("case 8a: exactly 3 days matches", () => {
    const line = {
      date: "2026-12-21",
      amount: 80000,
      direction: "DR",
      currency: "USD",
      payee: "SUNRISE PACKAGING",
    };

    const transactions = [
      {
        id: "T-110",
        date: "2026-12-18",
        amount: 80000,
        direction: "DR",
        currency: "USD",
        payee: "Sunrise Packaging",
      },
    ];

    expect(matchBankLine(line, transactions)).toEqual({
      status: "matched",
      transactionIds: ["T-110"],
    });
  });

  it("case 8b: 4 days does not match", () => {
    const line = {
      date: "2026-12-21",
      amount: 80000,
      direction: "DR",
      currency: "USD",
      payee: "SUNRISE PACKAGING",
    };

    const transactions = [
      {
        id: "T-111",
        date: "2026-12-17",
        amount: 80000,
        direction: "DR",
        currency: "USD",
        payee: "Sunrise Packaging",
      },
    ];

    expect(matchBankLine(line, transactions)).toEqual({
      status: "no_match",
      transactionIds: [],
    });
  });

  it("case 9: reference mismatch", () => {
    const line = {
      date: "2026-12-22",
      amount: 300000,
      direction: "DR",
      currency: "USD",
      payee: "METRO FLOUR SUPPLY",
      reference: "INV-3001",
    };

    const transactions = [
      {
        id: "T-112",
        date: "2026-12-22",
        amount: 300000,
        direction: "DR",
        currency: "USD",
        payee: "Metro Flour Supply",
        reference: "INV-3002",
      },
    ];

    expect(matchBankLine(line, transactions)).toEqual({
      status: "no_match",
      transactionIds: [],
    });
  });

  it("case 10: empty transaction list", () => {
    const line = {
      date: "2026-12-23",
      amount: 50000,
      direction: "DR",
      currency: "USD",
      payee: "CITY POWER CO",
    };

    expect(matchBankLine(line, [])).toEqual({
      status: "no_match",
      transactionIds: [],
    });
  });

  it("case 11: different currency", () => {
    const line = {
      date: "2026-12-24",
      amount: 70000,
      direction: "DR",
      currency: "USD",
      payee: "SUNRISE PACKAGING",
    };

    const transactions = [
      {
        id: "T-113",
        date: "2026-12-24",
        amount: 70000,
        direction: "DR",
        currency: "EUR",
        payee: "Sunrise Packaging",
      },
    ];

    expect(matchBankLine(line, transactions)).toEqual({
      status: "no_match",
      transactionIds: [],
    });
  });

  it("case 12: different payee", () => {
    const line = {
      date: "2026-12-25",
      amount: 110000,
      direction: "DR",
      currency: "USD",
      payee: "CITY POWER CO",
    };

    const transactions = [
      {
        id: "T-114",
        date: "2026-12-25",
        amount: 110000,
        direction: "DR",
        currency: "USD",
        payee: "Metro Flour Supply",
      },
    ];

    expect(matchBankLine(line, transactions)).toEqual({
      status: "no_match",
      transactionIds: [],
    });
  });

  it("case 13a: invalid calendar date", () => {
    const line = {
      date: "2026-03-02",
      amount: 80000,
      direction: "DR",
      currency: "USD",
      payee: "SUNRISE PACKAGING",
    };

    const transactions = [
      {
        id: "T-115",
        date: "2026-02-30",
        amount: 80000,
        direction: "DR",
        currency: "USD",
        payee: "SUNRISE PACKAGING",
      },
    ];

    expect(() => matchBankLine(line, transactions)).toThrow();
  });

  it("case 13b: wrong date format", () => {
    const line = {
      date: "2026-12-21",
      amount: 80000,
      direction: "DR",
      currency: "USD",
      payee: "SUNRISE PACKAGING",
    };

    const transactions = [
      {
        id: "T-116",
        date: "12/18/2026",
        amount: 80000,
        direction: "DR",
        currency: "USD",
        payee: "SUNRISE PACKAGING",
      },
    ];

    expect(() => matchBankLine(line, transactions)).toThrow();
  });

  it("case 14: empty reference is treated as missing", () => {
    const line = {
      date: "2026-12-26",
      amount: 90000,
      direction: "DR",
      currency: "USD",
      payee: "METRO FLOUR SUPPLY",
      reference: "",
    };

    const transactions = [
      {
        id: "T-117",
        date: "2026-12-26",
        amount: 90000,
        direction: "DR",
        currency: "USD",
        payee: "Metro Flour Supply",
        reference: "",
      },
      {
        id: "T-118",
        date: "2026-12-26",
        amount: 90000,
        direction: "DR",
        currency: "USD",
        payee: "Metro Flour Supply",
      },
    ];

    expect(matchBankLine(line, transactions)).toEqual({
      status: "several_possible",
      transactionIds: ["T-117", "T-118"],
    });
  });
});