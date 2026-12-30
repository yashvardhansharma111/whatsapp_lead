import { redirect } from "next/navigation";

/** The old address. Transfers live on /handovers. */
export default function TransfersRedirect() {
  redirect("/handovers");
}
