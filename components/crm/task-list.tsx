"use client";

import { Check, Plus } from "lucide-react";
import { useActionState, useState } from "react";

import { addTask, deleteCrmItem, toggleTask } from "@/app/actions/crm";
import { Field, FormFeedback } from "@/components/ui/form-controls";
import { Input } from "@/components/ui/input";
import { dueLabel } from "@/lib/domain/crm";
import { initialFormState } from "@/lib/forms";
import { cn } from "@/lib/utils";

import { ActionForm, DeleteButton } from "./action-form";

type Task = { id: string; title: string; dueOn: string; done: boolean };

export function TaskList({
  dealId,
  tasks,
  today,
}: {
  dealId: string;
  tasks: Task[];
  today: string;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="divide-y divide-line overflow-hidden rounded-(--radius-card) border border-line bg-surface">
      {tasks.map((task) => (
        <TaskRow key={task.id} task={task} today={today} />
      ))}
      {adding ? (
        <div className="p-4">
          <ActionForm
            action={addTask}
            hidden={{ deal_id: dealId }}
            submitLabel="Ajouter la tâche"
            onDone={() => setAdding(false)}
          >
            {(errors) => (
              <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
                <Field label="Tâche" htmlFor="task-title" error={errors.title}>
                  <Input
                    id="task-title"
                    name="title"
                    maxLength={200}
                    autoFocus
                    autoComplete="off"
                    placeholder="Envoyer un exemple"
                  />
                </Field>
                <Field label="Pour le" htmlFor="task-due" error={errors.due_on}>
                  <Input id="task-due" name="due_on" type="date" defaultValue={today} />
                </Field>
              </div>
            )}
          </ActionForm>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex min-h-12 w-full items-center gap-3 px-4 font-semibold text-link transition-colors hover:bg-bone"
        >
          <Plus aria-hidden="true" className="size-5" />
          Ajouter une tâche
        </button>
      )}
    </div>
  );
}

function TaskRow({ task, today }: { task: Task; today: string }) {
  const [state, action, pending] = useActionState(toggleTask, initialFormState);
  const late = !task.done && task.dueOn < today;
  return (
    <div className="flex items-center gap-2 pr-2">
      <form action={action} className="min-w-0 flex-1">
        <input type="hidden" name="id" value={task.id} />
        <input type="hidden" name="done" value={task.done ? "0" : "1"} />
        <button
          type="submit"
          disabled={pending}
          aria-label={`${task.done ? "Remettre à faire" : "Marquer comme faite"} : ${task.title}`}
          className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-bone disabled:opacity-60"
        >
          <span
            aria-hidden="true"
            className={cn(
              "flex size-5.5 shrink-0 items-center justify-center rounded-md border-2 border-brand",
              task.done && "bg-brand text-surface",
            )}
          >
            {task.done ? <Check className="size-3.5" strokeWidth={3.5} /> : null}
          </span>
          <span
            className={cn("min-w-0 flex-1 break-words", task.done && "text-muted line-through")}
          >
            {task.title}
          </span>
          {task.done ? null : (
            <span
              className={cn("shrink-0 text-sm", late ? "font-semibold text-danger" : "text-muted")}
            >
              {dueLabel(task.dueOn, null, today)}
            </span>
          )}
        </button>
        <FormFeedback state={state} toastOnSuccess={false} />
      </form>
      {task.done ? (
        <DeleteButton action={deleteCrmItem} values={{ id: task.id, kind: "task" }} />
      ) : null}
    </div>
  );
}
