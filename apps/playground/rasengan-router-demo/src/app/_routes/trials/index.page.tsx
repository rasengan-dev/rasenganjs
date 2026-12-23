export default function TrialsIndex() {
  return (
    <p className="empty">
      Choose how this panel should fail. In development the error overlay opens
      too: close it to see the error boundary. In production, the message of a
      server error does not reach the browser.
    </p>
  );
}

TrialsIndex.metadata = {
  title: 'Trials',
  description: 'Errors, and who catches them.',
};
