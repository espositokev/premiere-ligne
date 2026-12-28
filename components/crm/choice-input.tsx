"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form-controls";
import { Input } from "@/components/ui/input";

const NEW = "__nouveau";

/** Menu déroulant avec les valeurs déjà utilisées ; « Autre » laisse taper la nouvelle. */
export function ChoiceInput({
  id,
  name,
  choices,
  defaultValue = "",
  maxLength,
}: {
  id: string;
  name: string;
  choices: readonly string[];
  defaultValue?: string;
  maxLength: number;
}) {
  const [value, setValue] = useState(defaultValue);
  const [typing, setTyping] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (typing) input.current?.focus();
  }, [typing]);
  const options = value && !choices.includes(value) ? [value, ...choices] : choices;

  if (typing || options.length === 0) {
    return (
      <div className="flex gap-2">
        <Input
          ref={input}
          id={id}
          name={name}
          maxLength={maxLength}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          autoComplete="off"
          className="min-w-0 flex-1"
        />
        {typing ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setValue(defaultValue);
              setTyping(false);
            }}
          >
            Liste
            <span className="sr-only"> : revenir aux valeurs existantes</span>
          </Button>
        ) : null}
      </div>
    );
  }
  return (
    <Select
      id={id}
      name={name}
      value={value}
      onChange={(event) => {
        if (event.target.value === NEW) {
          setValue("");
          setTyping(true);
        } else setValue(event.target.value);
      }}
    >
      <option value="">Non précisé</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
      <option value={NEW}>+ Autre, à taper</option>
    </Select>
  );
}
