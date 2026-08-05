export function Placeholder({ title, note }: { title: string; note: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-6 text-center">
      <h1 className="font-display text-2xl font-bold">{title}</h1>
      <p className="text-muted-foreground">{note}</p>
      <a href="/" className="text-sm font-medium text-primary underline">
        Back to start
      </a>
    </main>
  );
}
