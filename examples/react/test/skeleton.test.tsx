import { Skeleton, SkeletonRegion } from "@harmo-ui/react";
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";

describe("Skeleton", () => {
  test("renders standalone shapes with aria-hidden and custom property dimensions", () => {
    expect(renderToStaticMarkup(<Skeleton />)).toBe('<span aria-hidden="true" class="hskeleton"></span>');
    expect(renderToStaticMarkup(<Skeleton width="100%" height={200} />)).toBe(
      '<span aria-hidden="true" class="hskeleton" style="--hskeleton-width:100%;--hskeleton-height:200px"></span>',
    );
    expect(renderToStaticMarkup(<Skeleton shape="circle" width={32} animated={false} />)).toBe(
      '<span aria-hidden="true" class="hskeleton" data-shape="circle" data-static="" style="--hskeleton-width:32px"></span>',
    );
  });

  test("renders multi-line text placeholders when lines > 1 and merges caller styles", () => {
    const html = renderToStaticMarkup(
      <Skeleton shape="text" lines={3} width="80%" style={{ flex: 1 }} />,
    );
    expect(html).toBe(
      '<span aria-hidden="true" class="hskeleton" data-shape="text" data-lines="" style="flex:1;--hskeleton-width:80%"><span class="hskeleton-line"></span><span class="hskeleton-line"></span><span class="hskeleton-line"></span></span>',
    );
    expect(renderToStaticMarkup(<Skeleton shape="text" lines={1} />)).toBe(
      '<span aria-hidden="true" class="hskeleton" data-shape="text"></span>',
    );
  });

  test("wraps content with aria-busy, inert, and overlay while loading, and drops them when loaded", () => {
    const loading = renderToStaticMarkup(
      <Skeleton loading={true} shape="circle">
        <span>Avatar</span>
      </Skeleton>,
    );
    expect(loading).toBe(
      '<div class="hskeleton-wrap" aria-busy="true"><div class="hskeleton-content" inert="" aria-hidden="true"><span>Avatar</span></div><span class="hskeleton hskeleton-overlay" data-shape="circle" aria-hidden="true"></span></div>',
    );

    const loaded = renderToStaticMarkup(
      <Skeleton loading={false}>
        <span>Avatar</span>
      </Skeleton>,
    );
    expect(loaded).toBe(
      '<div class="hskeleton-wrap"><div class="hskeleton-content"><span>Avatar</span></div></div>',
    );
  });

  test("wrapper width and height apply only while loading so loaded content is never constrained", () => {
    const loading = renderToStaticMarkup(
      <Skeleton loading={true} width="96px" height={20} style={{ alignSelf: "center" }}>
        <span>Not enabled</span>
      </Skeleton>,
    );
    expect(loading).toContain('style="align-self:center;--hskeleton-width:96px;--hskeleton-height:20px"');

    const loadedWithStyle = renderToStaticMarkup(
      <Skeleton loading={false} width="96px" height={20} style={{ alignSelf: "center" }}>
        <span>Not enabled</span>
      </Skeleton>,
    );
    expect(loadedWithStyle).toBe(
      '<div class="hskeleton-wrap" style="align-self:center"><div class="hskeleton-content"><span>Not enabled</span></div></div>',
    );

    const loadedPlain = renderToStaticMarkup(
      <Skeleton loading={false} width="96px">
        <span>Not enabled</span>
      </Skeleton>,
    );
    expect(loadedPlain).toBe(
      '<div class="hskeleton-wrap"><div class="hskeleton-content"><span>Not enabled</span></div></div>',
    );
  });

  test("SkeletonRegion sets aria-busy only while refreshing", () => {
    expect(renderToStaticMarkup(<SkeletonRegion>Live</SkeletonRegion>)).toBe(
      '<div class="hskeleton-region">Live</div>',
    );
    expect(renderToStaticMarkup(<SkeletonRegion refreshing>Live</SkeletonRegion>)).toBe(
      '<div class="hskeleton-region" aria-busy="true">Live</div>',
    );
  });
});
