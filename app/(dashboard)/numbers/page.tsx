import { PageHeader } from "@/components/ui";
import { WhatsAppTab } from "@/components/settings/WhatsAppTab";

/**
 * The WhatsApp numbers, on their own screen.
 *
 * They were one tab among nine inside Settings, which is where a thing goes when it is
 * set once and forgotten. These are not: a number is connected, tested, renamed, given a
 * catalogue, made default, disconnected and reconnected — and when a number stops
 * receiving, this is the screen someone needs to reach immediately rather than remember
 * which tab it was behind.
 */
export default function NumbersPage() {
  return (
    <div>
      <PageHeader
        title="WhatsApp numbers"
        description="Connect a number, check it is healthy, and choose which one sends by default."
      />
      <WhatsAppTab />
    </div>
  );
}
