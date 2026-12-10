import { render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import Home from "@/app/page";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("홈 화면은 서비스 제목과 날짜 고르기를 보여준다", () => {
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
  render(<Home />);

  expect(
    screen.getByRole("heading", { level: 1, name: "서울에서 놀면 뭐하니?!" })
  ).toBeInTheDocument();
  expect(screen.getByText("날짜 고르기")).toBeInTheDocument();
});
