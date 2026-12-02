"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Image as ImageIcon, Loader2, Wand2 } from "lucide-react";
import Layout from "../components/Layout";
import ChartPicker, {
  useNativitySelection,
} from "../components/nativity/ChartPicker";
import { api, type RouterOutputs } from "~/trpc/react";
import { buildComicPrompt, type PromptInput } from "~/lib/promptCompiler";

type Story = NonNullable<RouterOutputs["nativity"]["getLatestStory"]>;
type Scene = Story["scenes"][number];

type PuterWindow = Window & {
  puter?: {
    ai: {
      txt2img: (
        prompt: string,
        options: { model: string; quality: string },
      ) => Promise<{ src: string }>;
    };
  };
};

function aspectTypes(scene: Scene) {
  return scene.activeAspects
    .map((value) => {
      try {
        return JSON.parse(value)?.aspectType ?? value;
      } catch {
        return value;
      }
    })
    .filter(Boolean)
    .join(", ");
}

/** The same compiler the story pipeline uses, seeded by a persisted scene. */
function promptForScene(scene: Scene, story: Story) {
  const mood =
    scene.dominantPressure ??
    scene.storyFunction ??
    story.themes[0] ??
    "charged atmosphere";

  const input: PromptInput = {
    planet: scene.planet.toUpperCase() as PromptInput["planet"],
    phase: `${scene.sign} · house ${scene.house}`,
    aspect: aspectTypes(scene) || "dynamic alignment",
    colorPalette: ["muted amber", "charcoal", "soft gold"],
    dominantMood: mood,
    plotTwist:
      scene.storyFunction ??
      story.themes[0] ??
      "an unexpected turn shifts the scene",
    setting: "an atmospheric cosmic stage",
  };

  return buildComicPrompt(input);
}

export default function ImageLabPage() {
  const {
    chartId,
    setChartId,
    charts,
    isLoading: chartsLoading,
  } = useNativitySelection();

  const storyQuery = api.nativity.getLatestStory.useQuery(
    { nativityChartId: chartId || undefined },
    { enabled: Boolean(chartId), refetchOnWindowFocus: false },
  );

  const story = storyQuery.data;
  const scenes = useMemo(
    () => [...(story?.scenes ?? [])].sort((a, b) => b.intensity - a.intensity),
    [story],
  );

  const [sceneId, setSceneId] = useState("");
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [error, setError] = useState("");

  const selectedScene =
    scenes.find((scene) => scene.id === sceneId) ?? scenes[0];

  useEffect(() => {
    if (!sceneId && scenes[0]) setSceneId(scenes[0].id);
  }, [sceneId, scenes]);

  useEffect(() => {
    if (!selectedScene || !story) return;
    setPrompt(promptForScene(selectedScene, story));
  }, [selectedScene, story]);

  const generateImage = async () => {
    if (!prompt.trim()) return;

    setLoading(true);
    setError("");
    setImageUrl("");

    try {
      const target = window as PuterWindow;
      if (!target.puter) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://js.puter.com/v2/";
          script.async = true;
          script.onload = resolve;
          script.onerror = reject;
          document.body.appendChild(script);
        });
      }

      const img = await target.puter!.ai.txt2img(prompt, {
        model: "gpt-image-1-mini",
        quality: "low",
      });

      setImageUrl(img.src);
    } catch (err) {
      console.error(err);
      setError("Failed to generate image.");
    } finally {
      setLoading(false);
    }
  };

  const isLoading = chartsLoading || storyQuery.isLoading;

  return (
    <Layout>
      <div className="mx-auto w-full max-w-5xl space-y-5 text-[var(--color-primary-dark)]">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-black/10 pb-4">
          <div>
            <p className="font-mono text-[10px] font-black tracking-[0.28em] text-[var(--color-accent-orange)] uppercase">
              Studio // image pipeline
            </p>
            <h1 className="font-poster mt-2 text-4xl leading-none uppercase">
              Image Lab
            </h1>
            <p className="mt-2 max-w-xl text-sm font-medium opacity-55">
              Every prompt is compiled from a persisted planetary scene —
              planet, sign, house and active aspects — not typed from memory.
            </p>
          </div>
          {charts.length > 0 && (
            <ChartPicker
              chartId={chartId}
              onChange={setChartId}
              disabled={storyQuery.isLoading}
            />
          )}
        </header>

        {isLoading ? (
          <div className="flex min-h-[320px] items-center justify-center rounded-2xl border border-black/10 bg-white/60">
            <Loader2
              size={26}
              className="animate-spin text-[var(--color-accent-orange)]"
            />
          </div>
        ) : !chartId || charts.length === 0 ? (
          <EmptyState
            title="No nativity chart"
            body="Cast the birth moment once; the image lab reads the scenes compiled from that chart."
          />
        ) : !story || scenes.length === 0 ? (
          <EmptyState
            title="No compiled scenes"
            body="This chart has no transit story yet. Generate the current story from the dashboard, then return here."
          />
        ) : (
          <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
            <div className="space-y-4 rounded-2xl border border-black/10 bg-white/70 p-5">
              <label className="block">
                <span className="font-mono text-[10px] font-black tracking-[0.18em] uppercase opacity-45">
                  Planetary scene
                </span>
                <select
                  value={selectedScene?.id ?? ""}
                  onChange={(event) => setSceneId(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-[var(--color-accent-orange)]"
                >
                  {scenes.map((scene) => (
                    <option key={scene.id} value={scene.id}>
                      {scene.planet} · {scene.sign} · house {scene.house} ·{" "}
                      {scene.intensity.toFixed(0)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="font-mono text-[10px] font-black tracking-[0.18em] uppercase opacity-45">
                  Compiled prompt
                </span>
                <textarea
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  className="mt-2 h-56 w-full resize-none rounded-xl border border-black/10 bg-white p-3 font-mono text-[11px] leading-relaxed outline-none focus:border-[var(--color-accent-orange)]"
                />
              </label>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={generateImage}
                  disabled={loading || !prompt.trim()}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--color-primary-dark)] px-5 py-2.5 font-mono text-[10px] font-black tracking-[0.18em] text-[var(--color-primary-light)] uppercase transition-transform hover:-translate-y-0.5 disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Wand2 size={13} />
                  )}
                  {loading ? "Generating" : "Generate image"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    selectedScene &&
                    story &&
                    setPrompt(promptForScene(selectedScene, story))
                  }
                  className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2.5 font-mono text-[10px] font-black tracking-[0.18em] uppercase transition-colors hover:border-[var(--color-accent-orange)] hover:text-[var(--color-accent-orange)]"
                >
                  Recompile from scene
                </button>
              </div>

              {error && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-700">
                  {error}
                </div>
              )}
            </div>

            <div className="flex min-h-[380px] flex-col rounded-2xl border border-black/10 bg-white/70 p-5">
              <div className="mb-3 flex items-center gap-2">
                <ImageIcon
                  size={13}
                  className="text-[var(--color-accent-orange)]"
                />
                <span className="font-mono text-[10px] font-black tracking-[0.18em] uppercase opacity-45">
                  Artefact
                </span>
              </div>

              {imageUrl ? (
                <div className="space-y-3">
                  <img
                    src={imageUrl}
                    alt="Generated chart scene"
                    className="w-full rounded-xl border border-black/10"
                  />
                  <a
                    href={imageUrl}
                    download
                    className="inline-flex rounded-full border border-black/10 bg-white px-4 py-2 font-mono text-[10px] font-black tracking-[0.18em] uppercase transition-colors hover:border-[var(--color-accent-orange)]"
                  >
                    Download
                  </a>
                </div>
              ) : (
                <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-black/15 p-6 text-center text-xs font-semibold opacity-45">
                  The compiled scene prompt is on the left. Generate to render
                  the artefact.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-black/15 bg-white/60 px-6 text-center">
      <h3 className="font-poster text-3xl uppercase">{title}</h3>
      <p className="mt-3 max-w-sm text-sm font-semibold opacity-55">{body}</p>
    </div>
  );
}
