// 04b 회원 상세(PIN 잠김), 04c 회원 상세(가입 대기) · 주인: 진성민
// 서버가 가린 값을 그대로 보인다. 원문을 보거나 고치는 버튼은 두지 않는다(F-ADM-03).
import type { ReactNode } from 'react';
import { finishedSteps, memberStatus, memberSummary, SIGNUP_STEPS, timeLeft } from '../../domain/member.ts';
import { EMPTY, formatKst, orEmpty } from '../../lib/format.ts';
import type { AdminMember } from '../../types/index.ts';
import { Hint, Panel, Skeleton } from '../../ui/Panel.tsx';
import { StatusPill } from '../../ui/StatusPill.tsx';
import type { StatusTone } from '../../ui/theme.ts';
import { Screen } from '../layout/Screen.tsx';

type Props = {
  userId: number;
  /** 불러오는 중이면 undefined */
  member: AdminMember | undefined;
  /** 이 상세를 부른 시각. 가입 대기 남은 시간의 기준 */
  loadedAt: number;
  onBack: () => void;
};

export function MemberDetail({ userId, member, loadedAt, onBack }: Props) {
  const status = member ? memberStatus(member.status) : null;
  const summary = member ? memberSummary(member, loadedAt) : null;

  return (
    <Screen
      recording
      focusTitle
      crumb={{ parent: '회원', current: '회원 상세', onBack }}
      title={userId}
      badge={status ? <StatusPill solid label={status.label} tone={status.tone} /> : null}
      sub={
        summary ? (
          <>
            {summary.strong ? <strong>{summary.strong}</strong> : null} {summary.rest}
          </>
        ) : (
          '회원 상세를 불러오고 있어요'
        )
      }
    >
      <div className="members members--detail">
        <Panel title="회원 정보" foot={member ? '이 조회는 기록에 남았어요' : undefined}>
          <dl className="facts">
            <Fact label="회원번호" value={member ? String(member.userId) : null} />
            <Fact label="아이디" value={member ? orEmpty(member.loginIdMasked) : null} />
            <Fact label="이름" value={member ? orEmpty(member.nameMasked) : null} />
            <Fact label="전화번호" value={member ? orEmpty(member.phoneMasked) : null} />
            <Fact label="가입 신청" value={member ? formatKst(member.createdAt) : null} />
          </dl>
          <Hint lines={['아이디, 이름, 전화번호는 늘 가려져요.', '계좌번호는 보여 주지 않아요.']} />
        </Panel>

        <div className="members__right">
          <div className="tiles">{member ? <Tiles member={member} now={loadedAt} /> : [0, 1, 2].map((i) => <TileSkeleton key={i} />)}</div>
          <SignupSteps member={member} />
        </div>
      </div>
    </Screen>
  );
}

function Fact({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value ?? <Skeleton width={140} height={16} />}</dd>
    </div>
  );
}

function Tile({ label, tone, note, children }: { label: string; tone: StatusTone | 'dark'; note: string; children: ReactNode }) {
  return (
    <section className={`tile is-${tone}`} aria-label={label}>
      <h2 className="tile__label">{label}</h2>
      <p className="tile__value">{children}</p>
      <p className="tile__note">{note}</p>
    </section>
  );
}

function TileSkeleton() {
  return (
    <div className="tile">
      <Skeleton width={70} height={14} />
      <Skeleton width={120} height={44} />
      <Skeleton width={140} height={12} />
    </div>
  );
}

function Tiles({ member, now }: { member: AdminMember; now: number }) {
  return (
    <>
      <Tile label="본인인증" tone={member.identityVerified ? 'dark' : 'yel'} note="포트원 본인인증">
        {member.identityVerified ? '끝남' : '아직'}
      </Tile>
      {member.primaryAccountSet ? (
        <Tile label="주계좌" tone="grn" note="계좌번호는 보이지 않아요">
          등록됨
        </Tile>
      ) : member.status === 'PENDING' ? (
        <Tile label="주계좌" tone="yel" note="등록하면 다음 단계로 가요">
          아직
        </Tile>
      ) : (
        <Tile label="주계좌" tone="gry" note="등록된 주계좌가 없어요">
          없음
        </Tile>
      )}
      <LastTile member={member} now={now} />
    </>
  );
}

/** 이용 중이면 PIN(04b), 가입 대기면 남은 날(04c), 그 밖에는 계정 상태 */
function LastTile({ member, now }: { member: AdminMember; now: number }) {
  if (member.status === 'ACTIVE') {
    return member.pinLocked ? (
      <Tile label="PIN" tone="red" note="앱에서 본인인증을 하면 풀려요">
        잠김
      </Tile>
    ) : (
      <Tile label="PIN" tone="grn" note="송금과 갚기에 써요">
        사용 중
      </Tile>
    );
  }
  if (member.status === 'PENDING') {
    const left = timeLeft(member.pendingExpiresAt, now);
    return (
      <Tile label="가입 대기" tone="blue" note="7일이 지나면 가입이 끝나요">
        {left ? (
          <>
            <span className="tile__big">{left.value}</span>
            <span className="tile__unit">{left.unit} 남음</span>
          </>
        ) : member.pendingExpiresAt ? (
          '기한 지남'
        ) : (
          EMPTY
        )}
      </Tile>
    );
  }
  const status = memberStatus(member.status);
  return (
    <Tile label="계정 상태" tone={status.tone} note="회원 서비스에 저장된 상태예요">
      {status.label}
    </Tile>
  );
}

function SignupSteps({ member }: { member: AdminMember | undefined }) {
  const done = member ? finishedSteps(member) : null;
  const total = SIGNUP_STEPS.length;
  if (member && done === null) {
    return (
      <Panel title="가입 단계" className="steps">
        <p className="steps__unknown">
          {member.status === 'PENDING' ? '어느 단계에서 멈췄는지 받지 못했어요' : '가입 단계는 이용 중이거나 가입 대기일 때만 보여요'}
        </p>
      </Panel>
    );
  }
  return (
    <Panel title="가입 단계" className="steps" side={done === null ? undefined : done === total ? '모두 끝남' : `${total}단계 중 ${done}단계 끝남`}>
      <div className="steps__bars" aria-hidden="true">
        {SIGNUP_STEPS.map((name, i) => (
          <span key={name} className={done !== null && i < done ? 'is-done' : undefined} />
        ))}
      </div>
      <ol className="steps__list">
        {SIGNUP_STEPS.map((name, i) => {
          const state = done === null ? 'loading' : i < done ? 'done' : i === done ? 'here' : 'todo';
          return (
            <li key={name} className={`is-${state}`}>
              <span className="steps__no" aria-hidden="true">
                {i + 1}
              </span>
              <span className="steps__name">{name}</span>
              <span className="steps__state">
                {state === 'loading' ? <Skeleton width={48} height={14} /> : { done: '끝남', here: '여기서 멈춤', todo: '아직' }[state]}
              </span>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
