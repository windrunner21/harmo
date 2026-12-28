import type { ComponentPropsWithRef, CSSProperties, ReactNode } from "react";
import { withClass } from "./withClass.ts";

export type SkeletonShape = "rect" | "text" | "circle";

type Dimension = number | string;

interface SkeletonShared {
  shape?: SkeletonShape;
  width?: Dimension;
  height?: Dimension;
  animated?: boolean;
}

export type SkeletonStandaloneProps = SkeletonShared &
  Omit<ComponentPropsWithRef<"span">, "children"> & {
    lines?: number;
    loading?: undefined;
    children?: undefined;
  };

export type SkeletonWrapperProps = SkeletonShared &
  ComponentPropsWithRef<"div"> & {
    lines?: undefined;
    loading: boolean;
    children: ReactNode;
  };

export type SkeletonProps = SkeletonStandaloneProps | SkeletonWrapperProps;

const sizeOf = (value: Dimension | undefined) =>
  typeof value === "number" ? `${value}px` : value;

const withSize = (
  style: CSSProperties | undefined,
  width: Dimension | undefined,
  height: Dimension | undefined,
): CSSProperties | undefined => {
  if (width === undefined && height === undefined) return style;
  return {
    ...style,
    ...(width !== undefined ? { "--hskeleton-width": sizeOf(width) } : {}),
    ...(height !== undefined ? { "--hskeleton-height": sizeOf(height) } : {}),
  };
};

export const Skeleton = (props: SkeletonProps) => {
  if (props.loading !== undefined) {
    const {
      shape = "rect",
      width,
      height,
      animated = true,
      loading,
      className,
      style,
      children,
      ...rest
    } = props;

    return (
      <div
        {...rest}
        className={withClass("hskeleton-wrap", className)}
        aria-busy={loading || rest["aria-busy"] || undefined}
        style={loading ? withSize(style, width, height) : style}
      >
        <div
          className="hskeleton-content"
          inert={loading || undefined}
          aria-hidden={loading || undefined}
        >
          {children}
        </div>
        {loading && (
          <span
            className="hskeleton hskeleton-overlay"
            data-shape={shape === "rect" ? undefined : shape}
            data-static={animated ? undefined : ""}
            aria-hidden="true"
          />
        )}
      </div>
    );
  }

  const {
    shape = "rect",
    width,
    height,
    animated = true,
    lines,
    className,
    style,
    ...rest
  } = props;

  const count = lines !== undefined && Number.isFinite(lines) ? Math.floor(lines) : 1;
  const merged = withSize(style, width, height);

  if (count > 1) {
    return (
      <span
        aria-hidden="true"
        {...rest}
        className={withClass("hskeleton", className)}
        data-shape="text"
        data-lines=""
        data-static={animated ? undefined : ""}
        style={merged}
      >
        {Array.from({ length: count }, (_, index) => (
          <span key={index} className="hskeleton-line" />
        ))}
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      {...rest}
      className={withClass("hskeleton", className)}
      data-shape={shape === "rect" ? undefined : shape}
      data-static={animated ? undefined : ""}
      style={merged}
    />
  );
};

export interface SkeletonRegionProps extends ComponentPropsWithRef<"div"> {
  refreshing?: boolean;
}

export const SkeletonRegion = ({
  refreshing = false,
  className,
  ...props
}: SkeletonRegionProps) => (
  <div
    {...props}
    className={withClass("hskeleton-region", className)}
    aria-busy={refreshing || props["aria-busy"] || undefined}
  />
);
