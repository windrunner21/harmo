import { Button, Card, Skeleton, SkeletonRegion, Stat, StatGroup } from "@harmo-ui/react";
import { useState } from "react";

export const examples = {
  Shapes: () => (
    <>
      <Skeleton width="100%" height={120} />
      <Skeleton shape="text" width="60%" />
      <Skeleton shape="text" lines={3} />
      <div style={{ display: "flex", alignItems: "center", gap: "var(--harmo-space-sm)" }}>
        <Skeleton shape="circle" />
        <Skeleton shape="circle" width={32} height={32} />
      </div>
    </>
  ),

  Static: () => (
    <>
      <Skeleton width="100%" height={48} animated={false} />
      <Skeleton shape="text" lines={2} animated={false} />
    </>
  ),

  "Wrapping content": () => {
    const [loading, setLoading] = useState(true);

    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "var(--harmo-space-xs)",
          alignItems: "flex-start",
        }}
      >
        <Button
          variant="secondary"
          size="small"
          onClick={() => setLoading((current) => !current)}
        >
          {loading ? "Reveal content" : "Show skeleton"}
        </Button>
        <div
          style={{
            inlineSize: "100%",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(12rem, 1fr))",
            gap: "var(--harmo-space-sm)",
          }}
        >
          <Skeleton loading={loading}>
            <Card>
              <Stat
                label="Open tickets"
                value="142"
                trend={{ direction: "up", label: "+12%" }}
                caption="vs. last week"
              />
            </Card>
          </Skeleton>
          <Skeleton loading={false}>
            <Card>
              <Stat
                label="Resolved today"
                value="38"
                caption="Cached on mount"
              />
            </Card>
          </Skeleton>
        </div>
      </div>
    );
  },

  "Revalidating a region": () => {
    const [refreshing, setRefreshing] = useState(false);

    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "var(--harmo-space-xs)",
          alignItems: "flex-start",
        }}
      >
        <Button
          variant="secondary"
          size="small"
          onClick={() => setRefreshing((current) => !current)}
        >
          {refreshing ? "Finish refreshing" : "Start refreshing"}
        </Button>
        <SkeletonRegion refreshing={refreshing} style={{ inlineSize: "100%" }}>
          <StatGroup>
            <Stat label="Messages" value="12,480" caption="Last 7 days" />
            <Stat
              label="Response time"
              value="1m 42s"
              caption="Median first reply"
            />
          </StatGroup>
        </SkeletonRegion>
      </div>
    );
  },

  "Dashboard compositions": () => (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(16rem, 1fr))",
        gap: "var(--harmo-space-sm)",
      }}
    >
      <Card
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "var(--harmo-space-xs)",
        }}
        aria-busy="true"
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "var(--harmo-space-xs)",
          }}
        >
          <Skeleton shape="text" width="7rem" />
          <Skeleton width="3.5rem" height="1.25rem" />
        </div>
        <Skeleton width="6rem" height="2rem" />
        <Skeleton width="100%" height={160} />
      </Card>
      <Card
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "var(--harmo-space-sm)",
        }}
        aria-busy="true"
      >
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--harmo-space-xs)",
            }}
          >
            <Skeleton shape="circle" width={32} height={32} />
            <Skeleton shape="text" lines={2} style={{ flex: 1 }} />
            <Skeleton width="3.5rem" height="1.375rem" />
          </div>
        ))}
      </Card>
    </div>
  ),
};
