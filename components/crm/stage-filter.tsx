"use client";

import { useRouter } from "next/navigation";

import { Select } from "@/components/ui/form-controls";

/** Menu déroulant : toutes les étapes, ou une seule. */
export function StageFilter({
  current,
  options,
}: {
  current: string;
  options: { value: string; label: string; href: string }[];
}) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-3">
      <span className="text-sm font-semibold">Étape</span>
      <Select
        value={current}
        onChange={(event) => {
          const target = options.find((o) => o.value === event.target.value);
          if (target) router.push(target.href, { scroll: false });
        }}
        className="max-w-72"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </label>
  );
}
