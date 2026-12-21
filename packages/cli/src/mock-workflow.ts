export type MockRun = {
  provider: "mock";
  status: "completed";
  writes: [];
};

export function runMockWorkflow(): MockRun {
  return { provider: "mock", status: "completed", writes: [] };
}
