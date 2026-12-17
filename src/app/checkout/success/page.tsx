import { CheckoutSuccess } from "./CheckoutSuccess";

type Props = {
  searchParams: Promise<{ orderId?: string }>;
};

export default async function CheckoutSuccessPage({ searchParams }: Props) {
  const { orderId } = await searchParams;
  return <CheckoutSuccess orderId={orderId} />;
}
