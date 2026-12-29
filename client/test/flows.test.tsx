import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AuthPage from "../src/pages/AuthPage";
import NewItem from "../src/components/NewItem";
import ItemModal from "../src/components/ItemModal";
import ItemCard from "../src/components/ItemCard";

const auth = vi.hoisted(() => vi.fn());
vi.mock("../src/context/AuthContext", () => ({ useAuth: () => ({ user: null, authenticate: auth }) }));
vi.mock("../src/components/GoogleButton", () => ({ default: () => null }));

const calls = vi.hoisted(() => vi.fn());
vi.mock("../src/lib/api", () => ({ api: calls }));

afterEach(() => { cleanup(); vi.resetAllMocks(); });

test("login sends the email and password, and shows the error", async () => {
  auth.mockRejectedValue(new Error("Wrong email or password"));
  render(<MemoryRouter><AuthPage mode="login" /></MemoryRouter>);
  fireEvent.change(screen.getByPlaceholderText("Email"), { target: { value: "a@b.com" } });
  fireEvent.change(screen.getByPlaceholderText("Password"), { target: { value: "password123" } });
  fireEvent.click(screen.getByRole("button", { name: "Log in" }));
  expect(await screen.findByText("Wrong email or password")).toBeTruthy();
  expect(auth).toHaveBeenCalledWith("login", expect.objectContaining({ email: "a@b.com", password: "password123" }));
});

test("the upload popup sends one request for each file", async () => {
  calls.mockImplementation(async (path: string) => (path === "/folders/all" ? { folders: [] } : { item: { id: "1" } }));
  const onClose = vi.fn();
  render(<NewItem kind="file" onClose={onClose} onSaved={() => {}} />);
  const files = ["a.pdf", "b.pdf"].map((n) => new File(["%PDF-"], n));
  fireEvent.change(screen.getByLabelText("Files"), { target: { files } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(calls.mock.calls.filter(([path]) => path === "/files")).toHaveLength(2);
});

test("the visibility button calls the toggle", () => {
  const toggle = vi.fn();
  render(<ItemModal item={{ id: "1", type: "note", title: "n", visibility: "private" }} onClose={() => {}} pinned={false} onTogglePin={() => {}} onToggleVisibility={toggle} />);
  fireEvent.click(screen.getByRole("button", { name: "Private" }));
  expect(toggle).toHaveBeenCalled();
});

test("another person's saved public item has no owner buttons", () => {
  const storage = { getItem: () => null, setItem: () => {} };
  vi.stubGlobal("localStorage", storage);
  render(<ItemCard item={{ id: "2", type: "note", title: "theirs", owner_name: "Someone" }} onChange={() => {}} />);
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  vi.unstubAllGlobals();
});
