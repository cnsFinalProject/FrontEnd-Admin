// 04 회원 (처음), 04d 검색 결과 없음 · 주인: 진성민
// 결과가 1건인 화면은 피그마에 없다. 기능명세 F-ADM-03 「회원 행을 선택하면 상세」대로 04d 자리에 한 줄을 두었다.
import { memberStatus } from '../../domain/member.ts';
import { orEmpty } from '../../lib/format.ts';
import { isRepeatClick } from '../../lib/repeatPress.ts';
import type { AdminMemberSummary } from '../../types/index.ts';
import { Hint, Panel, Skeleton } from '../../ui/Panel.tsx';
import { SearchBox } from '../../ui/SearchBox.tsx';
import { StatusPill } from '../../ui/StatusPill.tsx';
import otterMag from '../../assets/otter/pose_mag.png';
import { Screen } from '../layout/Screen.tsx';

type Row = [label: string, value: string, note: string];

const WHAT_YOU_SEE: Row[] = [
  ['가입 상태', '이용 중, 가입 대기', '어느 단계에서 멈췄는지 보여요'],
  ['본인인증', '끝남, 아직', '저장이 끝난 값만 보여요'],
  ['주계좌', '등록됨, 아직', '계좌번호는 보이지 않아요'],
  ['PIN', '사용 중, 잠김', '송금이 막힌 이유를 알 수 있어요'],
];

/** 피그마 04d 의 예시 번호 그대로. 지어낸 값이다 */
const WHERE_TO_FIND: Row[] = [
  ['회원', '20412 또는 doyunpark01', '전체를 넣어요. 아이디는 대소문자 상관없어요'],
  ['계약', 'L-20261019-0007', '차용증에 적힌 문서번호'],
  ['거래', 'T-20261219-0412', '송금과 갚기의 요청번호'],
];

type Props = {
  text: string;
  onText: (value: string) => void;
  emptyError: boolean;
  loading: boolean;
  /** 아직 찾지 않았거나 찾는 중이면 undefined */
  items: AdminMemberSummary[] | undefined;
  onFind: () => void;
  onOpen: (userId: number) => void;
};

export function MemberSearch({ text, onText, emptyError, loading, items, onFind, onOpen }: Props) {
  const none = items?.length === 0;
  const first = !loading && items === undefined;

  return (
    <Screen
      recording
      title={
        items ? (
          <>
            검색 결과 <em>{items.length}건</em>
          </>
        ) : (
          '회원'
        )
      }
      sub={loading ? '회원을 찾고 있어요' : none ? '번호나 아이디를 끝까지 넣어야 찾아요' : items ? '회원을 누르면 상세로 가요' : '찾은 회원만 보여요'}
    >
      <div className="members members--search">
        <Panel className="members__find">
          {first ? <h2 className="members__ask">누구를 찾을까요?</h2> : null}
          <SearchBox
            key="search"
            label="회원 검색"
            placeholder="아이디나 회원번호를 끝까지 입력해 주세요"
            value={text}
            onChange={onText}
            onSubmit={onFind}
            error={emptyError ? '아이디나 회원번호를 입력해 주세요' : null}
            autoFocus
          />
          {first ? (
            <Hint
              lines={['이름이나 번호 일부로는 찾지 않아요. 앞뒤 빈칸은 저절로 지워요.', '아이디는 대문자와 소문자를 구분하지 않아요.']}
            />
          ) : null}
          {loading ? (
            <div className="member-row is-loading">
              <Skeleton width={180} height={24} />
              <Skeleton width={420} height={16} />
            </div>
          ) : null}
          {none ? (
            <div className="members__none">
              <h2>맞는 번호가 없어요</h2>
              <p>
                번호를 다시 확인해 주세요.
                <br />
                이름이나 번호 일부로는 찾지 않아요.
              </p>
            </div>
          ) : null}
          {items && !none ? (
            <ul className="members__result">
              {items.map((item) => (
                <li key={item.userId}>
                  <MemberRow item={item} onOpen={() => onOpen(item.userId)} />
                </li>
              ))}
            </ul>
          ) : null}
          <img className="members__otter" src={otterMag} alt="" width={255} height={300} />
        </Panel>

        <Panel
          title={none ? '화면마다 찾는 번호' : '찾으면 볼 수 있는 것'}
          foot={none ? '못 찾은 검색도 조회 기록에 남아요' : items ? '이 조회는 기록에 남았어요' : '회원을 찾으면 조회 기록이 남아요'}
        >
          <dl className="guide">
            {(none ? WHERE_TO_FIND : WHAT_YOU_SEE).map(([label, value, note]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  <strong>{value}</strong>
                  <span>{note}</span>
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    </Screen>
  );
}

function MemberRow({ item, onOpen }: { item: AdminMemberSummary; onOpen: () => void }) {
  const status = memberStatus(item.status);
  // 「찾기」를 두 번 누르면 두 번째 누름 때 이 줄이 그 자리에 와 있을 수 있다. 열지 않은 상세가 조회 기록에 남지 않게 넘긴다
  return (
    <button type="button" className="member-row" onClick={(event) => !isRepeatClick(event) && onOpen()}>
      <span className="member-row__top">
        <strong>
          <span className="visually-hidden">회원번호 </span>
          {item.userId}
        </strong>
        <StatusPill label={status.label} tone={status.tone} />
        <span className="member-row__go">상세 보기</span>
      </span>
      <span className="member-row__facts">
        <span>
          아이디 <b>{orEmpty(item.loginIdMasked)}</b>
        </span>
        <span>
          이름 <b>{orEmpty(item.nameMasked)}</b>
        </span>
        <span>
          전화번호 <b>{orEmpty(item.phoneMasked)}</b>
        </span>
      </span>
    </button>
  );
}
