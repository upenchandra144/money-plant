"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, ReceiptText, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ExpenseFormDialog } from "@/components/forms/expense-form-dialog";
import { CategoryIcon } from "@/components/expenses/category-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAppState } from "@/context/app-state-context";
import { getTotalExpenses } from "@/lib/calculations";
import { formatDate, formatMonthLabel } from "@/lib/format";
import type { Expense } from "@/types/finance";

export function ExpensesView() {
  const {
    loading,
    expenses,
    members,
    itemSuggestions,
    categorySuggestions,
    deleteExpense,
    canModifyExpense,
    formatMoney: formatINR,
  } = useAppState();
  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const [search, setSearch] = useState("");
  const [monthFilter, setMonthFilter] = useState("all");
  const [memberFilter, setMemberFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const [formOpen, setFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);

  const monthOptions = useMemo(() => {
    const keys = new Set(expenses.map((e) => e.date.slice(0, 7)));
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [expenses]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(categorySuggestions);
    for (const e of expenses) {
      if (e.category?.trim()) set.add(e.category.trim());
    }
    return Array.from(set);
  }, [categorySuggestions, expenses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (
        q &&
        !e.itemName.toLowerCase().includes(q) &&
        !(e.category ?? "").toLowerCase().includes(q) &&
        !(e.note ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      if (monthFilter !== "all" && !e.date.startsWith(monthFilter)) {
        return false;
      }
      if (memberFilter !== "all" && e.paidById !== memberFilter) {
        return false;
      }
      if (typeFilter !== "all" && e.type !== typeFilter) {
        return false;
      }
      if (categoryFilter === "__none__" && e.category?.trim()) {
        return false;
      }
      if (
        categoryFilter !== "all" &&
        categoryFilter !== "__none__" &&
        (e.category ?? "").toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }
      return true;
    });
  }, [expenses, search, monthFilter, memberFilter, typeFilter, categoryFilter]);

  const filteredTotal = useMemo(() => getTotalExpenses(filtered), [filtered]);
  const hasActiveFilters =
    search.trim() !== "" ||
    monthFilter !== "all" ||
    memberFilter !== "all" ||
    typeFilter !== "all" ||
    categoryFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setMonthFilter("all");
    setMemberFilter("all");
    setTypeFilter("all");
    setCategoryFilter("all");
  };

  const openAdd = () => {
    setEditingExpense(null);
    setFormOpen(true);
  };

  const openEdit = (exp: Expense) => {
    setEditingExpense(exp);
    setFormOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingExpense) return;
    const res = await deleteExpense(deletingExpense.id);
    if (!res.ok) {
      toast.error(res.error ?? "Unable to delete expense.");
    } else {
      toast.success(`Deleted ${deletingExpense.itemName}`);
    }
    setDeletingExpense(null);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-56" />
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-72 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Expense Tracker"
        title="Expenses"
        description="Everyday family expenses in INR. Personal and Family / Shared are classifications — everyone in the family can view all entries."
        actions={
          <Button
            onClick={openAdd}
            className="bg-[#1B4332] text-white hover:bg-[#143326]"
          >
            <Plus className="size-4" />
            Add Expense
          </Button>
        }
      />

      {itemSuggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
          <span className="mr-1 font-medium text-[#737A74]">Quick filter:</span>
          {itemSuggestions.slice(0, 6).map((item) => {
            const active = search.toLowerCase() === item.toLowerCase();
            return (
              <button
                key={item}
                type="button"
                onClick={() => setSearch(active ? "" : item)}
                className={
                  active
                    ? "rounded-full border border-[#1B4332] bg-[#1B4332] px-2.5 py-0.5 text-[11.5px] font-medium text-white"
                    : "rounded-full border border-[#E7E5DF] bg-white px-2.5 py-0.5 text-[11.5px] text-[#4B524C] transition-colors hover:border-[#C7DBD0] hover:bg-[#EBF3EE] hover:text-[#1B4332]"
                }
              >
                {item}
              </button>
            );
          })}
        </div>
      )}

      {/* Filter Bar */}
      <div className="rounded-lg border border-[#E7E5DF] bg-white p-3.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-3">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-[#737A74]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item, category, or note..."
              className="h-9 bg-[#FAF9F6] pl-8.5"
            />
          </div>

          <div className="lg:col-span-2">
            <Select
              value={monthFilter}
              onValueChange={(v) => v && setMonthFilter(v)}
            >
              <SelectTrigger className="h-9 w-full bg-[#FAF9F6]">
                <SelectValue>
                  {monthFilter === "all"
                    ? "All months"
                    : formatMonthLabel(monthFilter)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All months</SelectItem>
                {monthOptions.map((mk) => (
                  <SelectItem key={mk} value={mk}>
                    {formatMonthLabel(mk)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="lg:col-span-3">
            <Select
              value={categoryFilter}
              onValueChange={(v) => v && setCategoryFilter(v)}
            >
              <SelectTrigger className="h-9 w-full bg-[#FAF9F6]">
                <SelectValue>
                  {categoryFilter === "all"
                    ? "All categories"
                    : categoryFilter === "__none__"
                      ? "Uncategorized"
                      : categoryFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                <SelectItem value="__none__">Uncategorized</SelectItem>
                {categoryOptions.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="lg:col-span-2">
            <Select
              value={memberFilter}
              onValueChange={(v) => v && setMemberFilter(v)}
            >
              <SelectTrigger className="h-9 w-full bg-[#FAF9F6]">
                <SelectValue>
                  {memberFilter === "all"
                    ? "All members"
                    : memberMap.get(memberFilter)?.name ?? "All members"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All members</SelectItem>
                {members.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="lg:col-span-2">
            <Select
              value={typeFilter}
              onValueChange={(v) => v && setTypeFilter(v)}
            >
              <SelectTrigger className="h-9 w-full bg-[#FAF9F6]">
                <SelectValue>
                  {typeFilter === "all" ? "All types" : typeFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="Family / Shared">Family / Shared</SelectItem>
                <SelectItem value="Personal">Personal</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EEE8] pt-2.5 text-[12.5px]">
          <div className="flex flex-wrap items-center gap-3 text-[#4B524C]">
            <span>
              Showing{" "}
              <strong className="tabular-nums text-[#181A18]">
                {filtered.length}
              </strong>{" "}
              {filtered.length === 1 ? "expense" : "expenses"}
            </span>
            <span className="text-[#DCD9D0]">|</span>
            <span>
              Total:{" "}
              <strong className="tabular-nums text-[#1B4332]">
                {formatINR(filteredTotal)}
              </strong>
            </span>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#737A74] hover:text-[#181A18]"
            >
              <X className="size-3.5" />
              Clear filters
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ReceiptText className="size-5" />}
          title={hasActiveFilters ? "No matching expenses" : "No expenses yet"}
          description={
            hasActiveFilters
              ? "Try adjusting your search or filters to see recorded household expenses."
              : "Add your first family expense to start tracking everyday spending."
          }
          action={
            hasActiveFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : (
              <Button
                onClick={openAdd}
                className="bg-[#1B4332] text-white hover:bg-[#143326]"
              >
                <Plus className="size-4" />
                Add Expense
              </Button>
            )
          }
        />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-lg border border-[#E7E5DF] bg-white lg:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-[#FAF9F6] hover:bg-[#FAF9F6]">
                  <TableHead className="w-[120px] text-[12px] font-medium text-[#737A74]">
                    Date
                  </TableHead>
                  <TableHead className="text-[12px] font-medium text-[#737A74]">
                    Item
                  </TableHead>
                  <TableHead className="w-[130px] text-[12px] font-medium text-[#737A74]">
                    Category
                  </TableHead>
                  <TableHead className="text-[12px] font-medium text-[#737A74]">
                    Paid by
                  </TableHead>
                  <TableHead className="w-[140px] text-[12px] font-medium text-[#737A74]">
                    Type
                  </TableHead>
                  <TableHead className="w-[130px] text-right text-[12px] font-medium text-[#737A74]">
                    Amount
                  </TableHead>
                  <TableHead className="w-[90px] text-right text-[12px] font-medium text-[#737A74]">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((exp) => {
                  const member = memberMap.get(exp.paidById);
                  const editable = canModifyExpense(exp);
                  return (
                    <TableRow key={exp.id} className="hover:bg-[#FAF9F6]/70">
                      <TableCell className="tabular-nums text-[13px] text-[#4B524C]">
                        {formatDate(exp.date, "dd MMM yyyy")}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-[#181A18]">
                          {exp.itemName}
                        </div>
                        {exp.note && (
                          <div className="mt-0.5 line-clamp-1 text-[12px] text-[#737A74]">
                            {exp.note}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        {exp.category ? (
                          <Badge
                            variant="secondary"
                            className="inline-flex items-center gap-1 bg-[#F3F2EE] text-[11px] font-medium text-[#2E332F]"
                          >
                            <CategoryIcon
                              category={exp.category}
                              className="size-3 text-[#2D6A4F]"
                            />
                            {exp.category}
                          </Badge>
                        ) : (
                          <span className="text-[12px] text-[#9A9F9B]">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span
                            className="flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white"
                            style={{
                              backgroundColor: member?.avatarColor ?? "#52796F",
                            }}
                          >
                            {member?.initials ?? "??"}
                          </span>
                          <span className="text-[13px] text-[#2E332F]">
                            {member?.name ?? "Member"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className={
                            exp.type === "Family / Shared"
                              ? "bg-[#EBF3EE] text-[11.5px] font-medium text-[#1B4332]"
                              : "bg-[#F3F2EE] text-[11.5px] font-medium text-[#4B524C]"
                          }
                        >
                          {exp.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="tabular-nums text-right text-[13.5px] font-semibold text-[#181A18]">
                        {formatINR(exp.amount)}
                      </TableCell>
                      <TableCell className="text-right">
                        {editable ? (
                          <div className="inline-flex items-center gap-0.5">
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Edit ${exp.itemName}`}
                              onClick={() => openEdit(exp)}
                              className="text-[#4B524C] hover:bg-[#EBF3EE] hover:text-[#1B4332]"
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Delete ${exp.itemName}`}
                              onClick={() => setDeletingExpense(exp)}
                              className="text-[#4B524C] hover:bg-[#FBEDED] hover:text-[#B53D3D]"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#9A9F9B]">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-2.5 lg:hidden">
            {filtered.map((exp) => {
              const member = memberMap.get(exp.paidById);
              const editable = canModifyExpense(exp);
              return (
                <div
                  key={exp.id}
                  className="rounded-lg border border-[#E7E5DF] bg-white p-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-[#181A18]">
                        {exp.itemName}
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#737A74]">
                        {formatDate(exp.date, "dd MMM yyyy")} ·{" "}
                        {member?.name ?? "Member"}
                      </p>
                    </div>
                    <span className="tabular-nums shrink-0 text-[15px] font-semibold text-[#181A18]">
                      {formatINR(exp.amount)}
                    </span>
                  </div>

                  {exp.note && (
                    <p className="mt-2 text-[12.5px] text-[#4B524C]">
                      {exp.note}
                    </p>
                  )}

                  <div className="mt-3 flex items-center justify-between border-t border-[#F0EEE8] pt-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant="secondary"
                        className={
                          exp.type === "Family / Shared"
                            ? "bg-[#EBF3EE] text-[11px] font-medium text-[#1B4332]"
                            : "bg-[#F3F2EE] text-[11px] font-medium text-[#4B524C]"
                        }
                      >
                        {exp.type}
                      </Badge>
                      {exp.category && (
                        <Badge
                          variant="secondary"
                          className="inline-flex items-center gap-1 border border-[#E7E5DF] bg-[#FAF9F6] text-[11px] font-medium text-[#4B524C]"
                        >
                          <CategoryIcon
                            category={exp.category}
                            className="size-3 text-[#2D6A4F]"
                          />
                          {exp.category}
                        </Badge>
                      )}
                    </div>
                    {editable && (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(exp)}
                          className="h-7 px-2 text-[12px] text-[#4B524C]"
                        >
                          <Pencil className="size-3.5" />
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeletingExpense(exp)}
                          className="h-7 px-2 text-[12px] text-[#B53D3D]"
                        >
                          <Trash2 className="size-3.5" />
                          Delete
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <ExpenseFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingExpense={editingExpense}
      />

      <ConfirmDialog
        open={Boolean(deletingExpense)}
        onOpenChange={(open) => !open && setDeletingExpense(null)}
        title="Delete expense?"
        description={
          deletingExpense
            ? `Permanently delete "${deletingExpense.itemName}" (${formatINR(
                deletingExpense.amount
              )})?`
            : ""
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
