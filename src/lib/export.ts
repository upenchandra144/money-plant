import * as XLSX from "xlsx";
import type { Expense, FamilyMember } from "@/types/finance";

function buildRows(expenses: Expense[], members: FamilyMember[]) {
  const memberMap = new Map(members.map((m) => [m.id, m.name]));
  return expenses.map((e) => ({
    Date: e.date,
    Item: e.itemName,
    Category: e.category ?? "",
    "Amount (INR)": Number(e.amount.toFixed(2)),
    "Paid By": memberMap.get(e.paidById) ?? "Member",
    Type: e.type,
    Note: e.note ?? "",
  }));
}

export function exportExpensesToCSV(
  expenses: Expense[],
  members: FamilyMember[],
  filename = "money-plant-expenses.csv"
) {
  const rows = buildRows(expenses, members);
  const headers = [
    "Date",
    "Item",
    "Category",
    "Amount (INR)",
    "Paid By",
    "Type",
    "Note",
  ] as const;

  const escapeCell = (val: string | number) => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent = [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => escapeCell(r[h])).join(",")),
  ].join("\n");

  // UTF-8 BOM ensures Excel opens INR / Unicode text cleanly
  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportExpensesToExcel(
  expenses: Expense[],
  members: FamilyMember[],
  filename = "money-plant-expenses.xlsx",
  summary?: {
    periodLabel: string;
    total: number;
    personalTotal: number;
    sharedTotal: number;
    count: number;
  }
) {
  const rows = buildRows(expenses, members);
  const wb = XLSX.utils.book_new();

  const txSheet = XLSX.utils.json_to_sheet(rows);
  txSheet["!cols"] = [
    { wch: 13 },
    { wch: 24 },
    { wch: 18 },
    { wch: 14 },
    { wch: 20 },
    { wch: 16 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, txSheet, "Expenses");

  if (summary) {
    const summaryRows = [
      { Metric: "Reporting Period", Value: summary.periodLabel },
      { Metric: "Transaction Count", Value: summary.count },
      { Metric: "Total Expenses (INR)", Value: Number(summary.total.toFixed(2)) },
      {
        Metric: "Family / Shared (INR)",
        Value: Number(summary.sharedTotal.toFixed(2)),
      },
      {
        Metric: "Personal (INR)",
        Value: Number(summary.personalTotal.toFixed(2)),
      },
    ];
    const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
    summarySheet["!cols"] = [{ wch: 24 }, { wch: 24 }];
    XLSX.utils.book_append_sheet(wb, summarySheet, "Summary");
  }

  XLSX.writeFile(wb, filename);
}

export function exportPortfolioTransactionsToCSV(
  transactions: {
    date: string;
    allotmentDate: string | null;
    symbol: string;
    assetType: string;
    schemeCode: string | null;
    type: string;
    quantityRaw: string;
    executedPriceRaw: string;
    chargesRaw: string;
    grossAmountRaw: string | null;
    netAmountRaw: string | null;
    realisedPnl: number | null;
    isConfirmed: boolean;
    note?: string;
  }[],
  filename = "money-plant-portfolio-transactions.csv"
) {
  const headers = [
    "Order Date",
    "Allotment Date",
    "Symbol",
    "Asset Type",
    "Scheme Code",
    "Type",
    "Units / Qty",
    "Price / NAV (INR)",
    "Charges (INR)",
    "Gross Debited (INR)",
    "Net Proceeds (INR)",
    "Realised P&L (INR)",
    "Confirmed",
    "Note",
  ];

  const escapeCell = (val: string | number | boolean | null | undefined) => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = transactions.map((t) =>
    [
      t.date,
      t.allotmentDate ?? "",
      t.symbol,
      t.assetType,
      t.schemeCode ?? "",
      t.type,
      t.quantityRaw,
      t.executedPriceRaw,
      t.chargesRaw,
      t.grossAmountRaw ?? "",
      t.netAmountRaw ?? "",
      t.realisedPnl !== null ? t.realisedPnl.toFixed(2) : "",
      t.isConfirmed ? "Yes" : "No",
      t.note ?? "",
    ]
      .map(escapeCell)
      .join(",")
  );

  const csvContent = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
