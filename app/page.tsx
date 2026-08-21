import { redirect } from "next/navigation";

// `/` is the queue, per the route map in contracts/CONTRACT.md.

export default function Page() {
  redirect("/queue");
}
