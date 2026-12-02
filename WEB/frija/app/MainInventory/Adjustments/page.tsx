import MovementForm from "@/app/components/operations/MovementForm";

export const instant = false;

export default function Page() {
  return <MovementForm tipo="ADJUSTMENT" />;
}