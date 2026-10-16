// Inert parser fixture; no real users, network or application data.
export function safeExamples(input: string, node: HTMLElement) {
  const value = JSON.parse(input);
  node.textContent = input;
  const transport = { rejectUnauthorized: true };
  const socket = new WebSocket('wss://fixture.invalid');
  return <div>{input}</div>;
}
