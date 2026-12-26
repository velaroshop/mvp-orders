// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { cleanProfileName } from "@/lib/profile-name";

const update = vi.fn(async () => null);
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { name: "Reduxio", email: "contact@reduxio.ro" } }, update }),
}));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); update.mockClear(); });

describe("cleanProfileName", () => {
  it("trims, collapses spaces and enforces 2-60 characters", () => {
    expect(cleanProfileName("  Ion   Popescu ")).toEqual({ name: "Ion Popescu" });
    expect("error" in cleanProfileName("A")).toBe(true);
    expect("error" in cleanProfileName("   ")).toBe(true);
    expect("error" in cleanProfileName("x".repeat(61))).toBe(true);
    expect("error" in cleanProfileName(null)).toBe(true);
  });
});

describe("Account settings dialog", () => {
  it("shows the email read-only and saves the name, then refreshes the session", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ name: "Jupi" }) }));
    vi.stubGlobal("fetch", fetchMock);
    const { default: AccountSettingsDialog } = await import("../AccountSettingsDialog");
    render(createElement(AccountSettingsDialog, { onClose: () => {} }));

    const email = screen.getByDisplayValue("contact@reduxio.ro") as HTMLInputElement;
    expect(email.readOnly).toBe(true);
    const save = screen.getByRole("button", { name: "Salvează numele" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true); // nothing changed yet

    fireEvent.change(screen.getByDisplayValue("Reduxio"), { target: { value: "  Jupi " } });
    fireEvent.click(save);
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith("/api/user/profile", expect.objectContaining({ method: "PUT", body: JSON.stringify({ name: "Jupi" }) }));
    expect(screen.getByText("Numele a fost salvat.")).toBeTruthy();
  });

  it("shows the server error and does not refresh the session when saving fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => ({ error: "Nu merge" }) })));
    const { default: AccountSettingsDialog } = await import("../AccountSettingsDialog");
    render(createElement(AccountSettingsDialog, { onClose: () => {} }));
    fireEvent.change(screen.getByDisplayValue("Reduxio"), { target: { value: "Jupi" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvează numele" }));
    await waitFor(() => expect(screen.getByText("Nu merge")).toBeTruthy());
    expect(update).not.toHaveBeenCalled();
  });

  it("refuses an empty name before calling the server", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { default: AccountSettingsDialog } = await import("../AccountSettingsDialog");
    render(createElement(AccountSettingsDialog, { onClose: () => {} }));
    fireEvent.change(screen.getByDisplayValue("Reduxio"), { target: { value: " " } });
    fireEvent.click(screen.getByRole("button", { name: "Salvează numele" }));
    expect(screen.getByText("Numele trebuie să aibă minim 2 caractere.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
