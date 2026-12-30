import { redirect } from "next/navigation";

/** The old address. The screen lives at /admin/staff. */
export default function AdminAdminsRedirect() {
  redirect("/admin/staff");
}
