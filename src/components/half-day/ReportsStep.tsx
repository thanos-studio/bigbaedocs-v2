'use client';

import { useMemo } from 'react';
import { useDisclosure } from '@mantine/hooks';
import { Group, Paper, Text, TextInput, Textarea } from '@mantine/core';
import { IconAlertTriangle, IconCheck, IconFileText, IconPrinter, IconSparkles } from '@tabler/icons-react';

import {
  HALF_DAY_LIMITS,
  HALF_DAY_PERIOD,
  appliedDates,
  isReportComplete,
  isSchoolDay,
  getReport,
  type HalfDayData,
  type HalfDayReport,
  type HalfDayStep,
} from '@/lib/half-day';
import { printReports } from '@/lib/half-day-print';
import { buildReportSheet, reportFits, type SheetStudent } from '@/lib/half-day-sheets';
import { Button } from '@/lib/graphite/components';
import { WARN_BG, WARN_TEXT } from '@/lib/graphite/theme';
import {
  BORDER,
  CARD_RADIUS,
  CARD_SHADOW,
  DANGER,
  DONE_COLOR,
  GREEN_SOFT,
  INPUT_STYLES,
  SUB,
  SURFACE_SOFT,
  TEXT,
} from '@/lib/theme';
import { StepHeader } from '../editor-chrome';
import PhotoAttachments from './PhotoAttachments';
import PolishButton from './PolishButton';
import SheetPreviewModal from './SheetPreviewModal';

type ReportStatus = 'empty' | 'writing' | 'done';

function statusOf(data: HalfDayData): ReportStatus {
  if (isReportComplete(data)) return 'done';
  const report = getReport(data);
  return report.content.trim() !== '' || report.feeling.trim() !== '' ? 'writing' : 'empty';
}

const STATUS_LABEL: Record<ReportStatus, string> = { empty: '작성 전', writing: '작성 중', done: '작성 완료' };

function Counter({ value, limit }: { value: string; limit: number }) {
  return (
    <Text style={{ fontSize: 12, color: value.length >= limit ? DANGER : SUB }}>
      {value.length}/{limit}
    </Text>
  );
}

export default function ReportsStep({
  students,
  data,
  today,
  canAsk,
  polishing,
  polishError,
  photoUrls,
  photoBusy,
  photoError,
  onChangeReport,
  onAskAgent,
  onPolish,
  onAddPhotos,
  onRemovePhoto,
  onGoTo,
}: {
  students: SheetStudent[];
  data: HalfDayData;
  today: string;
  canAsk: boolean;
  polishing: boolean;
  polishError: string | null;
  photoUrls: Record<string, string>;
  photoBusy: boolean;
  photoError: string | null;
  onChangeReport: (patch: Partial<HalfDayReport>) => void;
  onAskAgent: () => void;
  onPolish: () => void;
  onAddPhotos: (files: File[]) => void;
  onRemovePhoto: (id: string) => void;
  onGoTo: (step: HalfDayStep) => void;
}) {
  const dates = appliedDates(data);
  const first = dates[0] ?? HALF_DAY_PERIOD.start;
  const last = dates[dates.length - 1] ?? HALF_DAY_PERIOD.end;
  const schoolDays = dates.filter(isSchoolDay).length;
  const report = getReport(data);
  const status = statusOf(data);
  const photos = report.photos ?? [];
  const fits = reportFits(report, photos.filter((photo) => photoUrls[photo.id] !== undefined));
  // 미리보기도 인쇄본과 같은 흐름 모드로 만든다. SheetPreview 가 여러 장으로 나눠 보여 준다.
  const html = useMemo(
    () => (students[0] ? buildReportSheet(students[0], data, undefined, photoUrls, true) : ''),
    [students, data, photoUrls]
  );
  const [previewOpened, { open: openPreview, close: closePreview }] = useDisclosure(false);

  if (dates.length === 0) {
    return (
      <Paper withBorder radius={CARD_RADIUS} p={24} style={{ backgroundColor: 'white', boxShadow: CARD_SHADOW }}>
        <StepHeader icon={IconFileText} title="결과 보고서" description="체험을 신청한 날이 있어야 보고서를 쓸 수 있어요." />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Text style={{ fontSize: 14, color: SUB }}>신청한 날이 있어야 보고서를 쓸 수 있어요.</Text>
          <Button variant="outline" onClick={() => onGoTo('plan')}>
            날짜 고르러 가기
          </Button>
        </div>
      </Paper>
    );
  }

  return (
    <Paper withBorder radius={CARD_RADIUS} p={24} style={{ backgroundColor: 'white', boxShadow: CARD_SHADOW }}>
      <StepHeader
        icon={IconFileText}
        title="결과 보고서"
        description={`신청한 기간 전체를 보고서 한 장에 적어요. ${first} ~ ${last} (${schoolDays}일). 실시 마지막 날부터 7일 이내예요.`}
      />
      <div style={{ display: 'grid', gap: 12, marginTop: 14 }}>
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'minmax(0, 1fr)' }}>
          <TextInput
            label="장소 (날짜별)"
            description="신청한 날마다 한 줄씩 적히고, 인쇄될 때 날짜가 함께 찍혀요."
            value={report.place ?? ''}
            maxLength={HALF_DAY_LIMITS.reportPlace}
            onChange={(event) => onChangeReport({ place: event.currentTarget.value })}
            rightSection={<Counter value={report.place ?? ''} limit={HALF_DAY_LIMITS.reportPlace} />}
            rightSectionWidth={52}
            styles={INPUT_STYLES}
          />
          <TextInput
            label="목적 (날짜별)"
            description="신청한 날마다 한 줄씩 적히고, 인쇄될 때 날짜가 함께 찍혀요."
            value={report.purpose ?? ''}
            maxLength={HALF_DAY_LIMITS.reportPurpose}
            onChange={(event) => onChangeReport({ purpose: event.currentTarget.value })}
            rightSection={<Counter value={report.purpose ?? ''} limit={HALF_DAY_LIMITS.reportPurpose} />}
            rightSectionWidth={52}
            styles={INPUT_STYLES}
          />
        </div>

        <Textarea
          label="체험내용"
          description="무엇을 보고 했는지 구체적으로, 다녀온 뒤의 말투로 적어요."
          autosize
          minRows={4}
          maxRows={10}
          value={report.content}
          maxLength={HALF_DAY_LIMITS.reportContent}
          onChange={(event) => onChangeReport({ content: event.currentTarget.value })}
          styles={INPUT_STYLES}
        />
        <Group justify="flex-end" mt={-6}>
          <Counter value={report.content} limit={HALF_DAY_LIMITS.reportContent} />
        </Group>

        <Textarea
          label="느낀 점"
          autosize
          minRows={3}
          maxRows={8}
          value={report.feeling}
          maxLength={HALF_DAY_LIMITS.reportFeeling}
          onChange={(event) => onChangeReport({ feeling: event.currentTarget.value })}
          styles={INPUT_STYLES}
        />
        <Group justify="flex-end" mt={-6}>
          <Counter value={report.feeling} limit={HALF_DAY_LIMITS.reportFeeling} />
        </Group>

        <TextInput
          label="첨부자료"
          description="사진, 입장권처럼 함께 낼 증빙을 적어 두면 보고서 칸에 들어가요."
          placeholder="예: 입장권 사진, 상담 확인증"
          value={report.attachmentNote}
          maxLength={HALF_DAY_LIMITS.reportAttachment}
          onChange={(event) => onChangeReport({ attachmentNote: event.currentTarget.value })}
          rightSection={<Counter value={report.attachmentNote} limit={HALF_DAY_LIMITS.reportAttachment} />}
          rightSectionWidth={56}
          styles={INPUT_STYLES}
        />

        <PhotoAttachments
          photos={photos}
          urls={photoUrls}
          busy={photoBusy}
          error={photoError}
          active={true}
          onAdd={onAddPhotos}
          onRemove={onRemovePhoto}
        />

        {!fits && (
          <div
            role="alert"
            style={{ display: 'flex', alignItems: 'center', gap: 8, backgroundColor: WARN_BG, borderRadius: 8, padding: '9px 12px' }}
          >
            <IconAlertTriangle size={16} color={WARN_TEXT} style={{ flexShrink: 0 }} />
            <Text style={{ fontSize: 13, color: WARN_TEXT }}>
              글이나 사진이 많아서 인쇄할 때 A4 두 장으로 넘어가요. 한 장에 담으려면 조금 줄여 주세요.
            </Text>
          </div>
        )}

        <Group gap={8} wrap="wrap" mt={4}>
          <Button variant="outline" leftIcon={<IconSparkles size={16} />} disabled={!canAsk} onClick={onAskAgent}>
            AI로 쓰기
          </Button>
          {(report.content.trim() !== '' || report.feeling.trim() !== '') && (
            <PolishButton
              tooltip="대충 적은 체험내용과 느낀 점을 보고서 문장으로 다듬어요"
              appearance="button"
              loading={polishing}
              disabled={!canAsk}
              onClick={onPolish}
            />
          )}
          <Button variant="outline" onClick={openPreview}>
            미리보기
          </Button>
          <Button
            variant="solid"
            leftIcon={<IconPrinter size={16} />}
            disabled={students.length === 0}
            onClick={() => void printReports(students, data, photoUrls)}
          >
            보고서 인쇄
          </Button>
        </Group>

        {polishError && (
          <Text role="alert" style={{ fontSize: 13, color: DANGER }}>
            {polishError}
          </Text>
        )}

        <SheetPreviewModal
          opened={previewOpened}
          html={html}
          label="결과 보고서 미리보기"
          title="보고서 미리보기"
          onPrint={() => void printReports(students, data, photoUrls)}
          onClose={closePreview}
        />
      </div>

      <Text style={{ fontSize: 13, color: SUB, lineHeight: 1.6, marginTop: 16, display: 'flex', alignItems: 'flex-start', gap: 6 }}>
        <IconCheck size={14} style={{ marginTop: 3, flexShrink: 0 }} />
        <span>보고서를 내지 않으면 그 날은 미인정 결석으로 처리돼요. 사진이나 입장권 같은 증빙은 인쇄한 보고서에 붙여 내세요.</span>
      </Text>
    </Paper>
  );
}
