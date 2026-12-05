'use client';

import { useEffect, useRef, useState } from 'react';

import { SHEET_HEIGHT, SHEET_WIDTH } from '@/lib/half-day-sheets';
import { BORDER } from '@/lib/theme';
import { R, SHADOW } from '@/lib/graphite/theme';

const A4_RATIO = `${SHEET_WIDTH} / ${SHEET_HEIGHT}`;

/**
 * A4 양식(794×1123px)을 카드 폭에 맞춰 줄여서 보여준다.
 * 흐름 모드 양식(내용이 길어 여러 장 넘어가는 보고서)은 A4 높이마다 잘라 장별로 보여 준다.
 * 실제 높이는 화면 밖 숨은 측정 칸에서 재므로, 장을 나눠 그려도 다시 잴 수 있다.
 * html 은 half-day-sheets 가 만든 문자열이며, 사용자 입력은 모두 이스케이프되어 있다.
 */
export default function SheetPreview({ html, label }: { html: string; label: string }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.75);
  /** 숨은 측정 칸에서 잰 양식 전체 높이(px). A4 한 장보다 크면 장별로 잘라 보여 준다. */
  const [sheetHeight, setSheetHeight] = useState(SHEET_HEIGHT);

  useEffect(() => {
    const frame = frameRef.current;
    const measure = measureRef.current;
    if (!frame || !measure) return;

    const observer = new ResizeObserver(([entry]) => {
      if (entry) setScale(entry.contentRect.width / SHEET_WIDTH);
    });
    // 콘텐츠 높이는 html 이 실린 숨은 칸에서 재고, 배율은 카드 폭에서 잰다.
    const sheetObserver = new ResizeObserver(([entry]) => {
      if (entry) setSheetHeight(Math.max(SHEET_HEIGHT, Math.ceil(entry.contentRect.height)));
    });
    observer.observe(frame);
    sheetObserver.observe(measure);
    return () => {
      observer.disconnect();
      sheetObserver.disconnect();
    };
  }, []);

  const pageCount = Math.max(1, Math.ceil(sheetHeight / SHEET_HEIGHT));
  const pages = Array.from({ length: pageCount }, (_, index) => index * SHEET_HEIGHT);

  return (
    <div style={{ display: 'grid', gap: 16 }} aria-label={label}>
      {/* 화면 밖 숨은 측정 칸: 흐름 모드 양식의 실제 높이를 잰다. */}
      <div
        ref={measureRef}
        aria-hidden
        style={{
          position: 'absolute',
          left: -99999,
          top: 0,
          width: SHEET_WIDTH,
          pointerEvents: 'none',
          userSelect: 'none',
        }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {/* 카드 폭을 재는 기준 칸. 한 장짜리 양식은 이 첫 장 안에 바로 그려도 무방하지만, 장별 그리기와 동일하게 둔다. */}
      <div ref={frameRef} style={{ position: 'absolute', width: '100%', visibility: 'hidden' }} aria-hidden />
      {pages.map((top, index) => (
        <div
          key={top}
          role="img"
          aria-label={pageCount === 1 ? label : `${label} ${index + 1}쪽`}
          style={{
            position: 'relative',
            width: '100%',
            aspectRatio: A4_RATIO,
            overflow: 'hidden',
            backgroundColor: 'white',
            border: `1px solid ${BORDER}`,
            borderRadius: R.md,
            boxShadow: SHADOW.paper,
          }}
        >
          <div
            style={{
              width: SHEET_WIDTH,
              height: SHEET_HEIGHT,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          >
            <div
              style={{
                width: SHEET_WIDTH,
                height: sheetHeight,
                clipPath: `inset(${top}px 0 ${Math.max(0, sheetHeight - top - SHEET_HEIGHT)}px 0)`,
              }}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </div>
          {pageCount > 1 && (
            <div
              style={{
                position: 'absolute',
                right: 10,
                bottom: 10,
                fontSize: 12,
                color: 'rgba(0,0,0,.45)',
              }}
            >
              {index + 1} / {pageCount}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
