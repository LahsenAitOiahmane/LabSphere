// Inert parser fixture; no node/browser executes this file.
export function unsafeExamples(input: string, node: HTMLElement) {
  eval(input); // nosemgrep: must NOT suppress the gate
  new Function(input);
  node.innerHTML = input;
  document.write(input);
  const transport = { rejectUnauthorized: false };
  const socket = new WebSocket('ws://fixture.invalid');
  return <div dangerouslySetInnerHTML={{ __html: input }} />;
}
