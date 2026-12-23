import "dotenv/config";
import { inviteFirstAdmin, staffInviteSchema } from "@/lib/admin/users";
import { db } from "@/lib/db";
import { parseInput } from "@/lib/validation";

const [email, firstName, lastName] = process.argv.slice(2);
const input = parseInput(staffInviteSchema, { role: "ADMIN", email, firstName, lastName });
const result = input.ok ? await inviteFirstAdmin(input.data) : input;
if (result.ok) console.info(`Администратор создан. Откройте ссылку и задайте пароль, она работает 7 дней и только один раз:\n${result.data}`);
else {
  console.error("Как запускать: pnpm admin:create почта Имя Фамилия");
  console.error(Object.values(result.error.fields ?? { form: result.error.message }).join("\n"));
  process.exitCode = 1;
}
await db.$disconnect();
