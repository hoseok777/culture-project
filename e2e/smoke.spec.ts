import { expect, test } from "@playwright/test";

test("홈 화면이 열리고 서비스 제목이 보인다", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("서울에서 놀면 뭐하니?!");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "서울에서 놀면 뭐하니?!"
  );
});
