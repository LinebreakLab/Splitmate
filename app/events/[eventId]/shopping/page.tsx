import { getEventOverview } from '@/lib/data/event';
import { getShoppingData } from '@/lib/data/shopping';
import { ShoppingList } from '@/components/shopping/shopping-list';

export default async function ShoppingPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const [overview, shopping] = await Promise.all([
    getEventOverview(eventId),
    getShoppingData(eventId),
  ]);
  if (!overview) return null;

  return (
    <ShoppingList
      eventId={eventId}
      categories={shopping.categories.map((c) => ({ id: c.id, name: c.name }))}
      items={shopping.items.map((i) => ({
        id: i.id,
        name: i.name,
        is_purchased: i.is_purchased,
        shopping_category_id: i.shopping_category_id,
        estimated_cents: i.estimated_cents,
        actual_cents: i.actual_cents,
        responsible_participant_id: i.responsible_participant_id,
        converted_expense_id: i.converted_expense_id,
      }))}
      participants={overview.activeParticipants.map((p) => ({ id: p.id, name: p.display_name }))}
      expenseCategories={overview.categories.map((c) => ({ id: c.id, name: c.name }))}
      canEdit={overview.canEdit}
    />
  );
}
