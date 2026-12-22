-- Историю XP и метрик нельзя ни переписать, ни удалить: исправление делается новой записью
DROP TRIGGER xp_transaction_append_only ON "XpTransaction";
DROP TRIGGER metric_append_only ON "Metric";
ALTER FUNCTION forbid_update() RENAME TO forbid_change;

CREATE TRIGGER xp_transaction_append_only BEFORE UPDATE OR DELETE ON "XpTransaction"
  FOR EACH ROW EXECUTE FUNCTION forbid_change();
CREATE TRIGGER metric_append_only BEFORE UPDATE OR DELETE ON "Metric"
  FOR EACH ROW EXECUTE FUNCTION forbid_change();

-- Пользователь удаляется мягко, каскад от него к истории больше не нужен
ALTER TABLE "XpTransaction" DROP CONSTRAINT "XpTransaction_userId_fkey";
ALTER TABLE "XpTransaction" ADD CONSTRAINT "XpTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
