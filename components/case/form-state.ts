// Result shape shared by the case server actions and the forms that call them.
// It lives outside app/actions.ts because a "use server" module may export
// nothing but async functions.

export interface ActionResult {
  status: "idle" | "success" | "error";
  message: string;
}

export const IDLE_RESULT: ActionResult = { status: "idle", message: "" };
