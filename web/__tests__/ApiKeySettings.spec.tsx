import { render, screen, waitFor } from "@testing-library/react";
import ApiKeySettings from "@/components/settings/ApiKeySettings";

const getUserApiKeys = vi.fn();

vi.mock("@/actions/apiKey.actions", () => ({
  getUserApiKeys: () => getUserApiKeys(),
  saveApiKey: vi.fn(),
  deleteApiKey: vi.fn(),
}));

vi.mock("@/lib/toast", () => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

describe("ApiKeySettings — cloud providers only", () => {
  beforeEach(() => {
    getUserApiKeys.mockResolvedValue({ success: true, data: [] });
  });

  it("lists the four cloud providers and never Ollama", async () => {
    render(<ApiKeySettings />);

    await waitFor(() =>
      expect(screen.getByText("Google Gemini")).toBeInTheDocument(),
    );
    expect(screen.getByText("OpenAI")).toBeInTheDocument();
    expect(screen.getByText("DeepSeek")).toBeInTheDocument();
    expect(screen.getByText("OpenRouter")).toBeInTheDocument();
    expect(screen.queryByText(/Ollama/i)).toBeNull();
  });

  it("still shows a stored cloud key", async () => {
    getUserApiKeys.mockResolvedValue({
      success: true,
      data: [
        {
          id: "k1",
          provider: "gemini",
          last4: "AIza",
          displayValue: undefined,
          label: null,
          createdAt: new Date(),
          lastUsedAt: null,
        },
      ],
    });

    render(<ApiKeySettings />);

    await waitFor(() => expect(screen.getByText(/AIza/)).toBeInTheDocument());
    expect(screen.queryByText(/Ollama/i)).toBeNull();
  });
});
