import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase/client";

interface ListingsSubscriber {
  onChange: () => void;
  onStatus?: (live: boolean) => void;
}

const CHANNEL_NAME = "marketplace-listings-live";
const subscribers = new Set<ListingsSubscriber>();

let activeChannel: RealtimeChannel | null = null;
let isSubscribed = false;
let pendingTeardown: ReturnType<typeof setTimeout> | null = null;
let removingPromise: Promise<unknown> | null = null;

async function ensureChannelStarted(supabase: SupabaseClient): Promise<void> {
  if (removingPromise !== null) {
    await removingPromise;
  }
  if (subscribers.size === 0 || activeChannel !== null) {
    return;
  }

  const channel = supabase
    .channel(CHANNEL_NAME)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "listings" },
      () => {
        for (const subscriber of subscribers) {
          subscriber.onChange();
        }
      },
    );

  activeChannel = channel.subscribe((status) => {
    const live = status === "SUBSCRIBED";
    isSubscribed = live;
    for (const subscriber of subscribers) {
      subscriber.onStatus?.(live);
    }
  });
}

function scheduleTeardown(): void {
  if (
    subscribers.size > 0 ||
    activeChannel === null ||
    pendingTeardown !== null
  ) {
    return;
  }

  pendingTeardown = setTimeout(() => {
    pendingTeardown = null;
    if (subscribers.size > 0 || activeChannel === null) {
      return;
    }

    const channelToRemove = activeChannel;
    activeChannel = null;
    isSubscribed = false;

    const supabase = getSupabaseClient();
    if (supabase === null) return;

    const cleanup = supabase
      .removeChannel(channelToRemove)
      .catch(() => undefined);
    removingPromise = cleanup;

    void cleanup.finally(() => {
      if (removingPromise === cleanup) {
        removingPromise = null;
      }
    });
  }, 0);
}

export function subscribeToListings(
  onChange: () => void,
  onStatus?: (live: boolean) => void,
): () => void {
  const supabase = getSupabaseClient();
  if (supabase === null) {
    return () => {};
  }

  const subscriber: ListingsSubscriber = { onChange, onStatus };
  subscribers.add(subscriber);

  if (pendingTeardown !== null) {
    clearTimeout(pendingTeardown);
    pendingTeardown = null;
  }

  if (activeChannel !== null) {
    if (isSubscribed && onStatus) {
      queueMicrotask(() => {
        if (subscribers.has(subscriber) && isSubscribed) {
          onStatus(true);
        }
      });
    }
  } else {
    void ensureChannelStarted(supabase);
  }

  return () => {
    if (!subscribers.delete(subscriber)) return;
    scheduleTeardown();
  };
}
