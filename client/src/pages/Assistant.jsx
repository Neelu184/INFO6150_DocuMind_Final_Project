import ChatPanel from '../components/ChatPanel';

export default function Assistant() {
  return (
    <div className="space-y-5">
      <div><h1 className="page-title">AI Assistant</h1><p className="mt-1 text-sm text-muted">Ask across every document you own or that has been shared with you. Each answer names the documents it used.</p></div>
      <ChatPanel height="h-[calc(100vh-14rem)] min-h-[420px]" suggestions={['Which invoices are due this month?', 'What are the termination terms in my contracts?', 'Summarise our remote work rules', 'List every amount over $1,000']} />
    </div>
  );
}
