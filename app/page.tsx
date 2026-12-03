import App from "@/components/App";
import { QueryStory } from "@/components/QueryStory";
import { Accuracy, type Results } from "@/components/Accuracy";
import results from "@/eval/results.json";

export default function Home() {
  return (
    <main>
      <App />
      <div className="mx-auto w-full max-w-5xl px-4 pb-16 sm:px-6">
        <QueryStory />
        <Accuracy r={results as Results} />
        <footer className="mt-12 border-t border-line pt-6 text-sm text-mute">
          Chinook is a sample database of a fictional music store.
        </footer>
      </div>
    </main>
  );
}
