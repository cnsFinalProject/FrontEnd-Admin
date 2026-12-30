// 06b 확인 중, 06c 실패 · 주인: 진성민
// 처리 중과 완료는 피그마에 따로 없어 같은 틀에 색과 문장만 바꾼다. 계좌번호와 이름은 받지도 보이지도 않는다(F-ADM-05).
import { useState, type ReactNode } from 'react';
import { kindText, transferView } from '../../domain/transfer.ts';
import { formatKstSecond } from '../../lib/day.ts';
import { EMPTY } from '../../lib/format.ts';
import { formatWon, wonParts } from '../../lib/money.ts';
import type { AdminTransfer } from '../../types/lookups.ts';
import { Panel } from '../../ui/Panel.tsx';
import { SearchBox } from '../../ui/SearchBox.tsx';
import { StatusPill } from '../../ui/StatusPill.tsx';
import { Screen } from '../layout/Screen.tsx';
import { requestNoError } from './transferLookup.ts';

type Props = {
  transfer: AdminTransfer;
  /** 조회한 때. 몇 분째인지 여기까지로 센다 */
  loadedAt: number;
  /** 다른 거래 찾기 */
  onFind: (requestNo: string) => void;
  onBack: () => void;
};

export function TransferDetail({ transfer, loadedAt, onFind, onBack }: Props) {
  const view = transferView(transfer, loadedAt);
  const kind = kindText(transfer.kind);
  const amount = wonParts(transfer.amount);

  return (
    <Screen
      recording
      focusTitle
      crumb={{ parent: '거래', current: '조회 결과', onBack }}
      title={transfer.requestNo}
      badge={
        <span className="transfer-badge">
          <StatusPill label={view.label} tone={view.tone} />
        </span>
      }
      sub={
        <>
          <strong>
            {kind} {formatWon(transfer.amount)}
          </strong>
          , {view.summary}
        </>
      }
    >
      <div className="transfers transfers--detail">
        <div className="transfers__column">
          <section className={`transfer-state is-${view.tone}`} aria-label="거래 상태">
            <p className="transfer-state__label">{view.label}</p>
            <h2>{view.headline}</h2>
            {view.lines.map((line) => (
              <p key={line} className="transfer-state__line">
                {line}
              </p>
            ))}
          </section>
          <Panel title="거래 정보" className="transfers__facts">
            <dl className="transfer-facts">
              <Fact label="요청번호">{transfer.requestNo}</Fact>
              <Fact label="구분">{kind}</Fact>
              <Fact label="금액">{formatWon(transfer.amount)}</Fact>
              <Fact label="상태">
                <StatusPill solid label={view.label} tone={view.tone} />
              </Fact>
              <Fact label="실패 이유">{view.failure ? <span className="transfer-facts__failure">{view.failure}</span> : EMPTY}</Fact>
              <Fact label="요청한 때">{formatKstSecond(transfer.requestedAt)}</Fact>
              <Fact label="끝난 때">{formatKstSecond(transfer.completedAt)}</Fact>
            </dl>
          </Panel>
        </div>
        <div className="transfers__column">
          <section className="panel transfer-amount" aria-label="금액">
            <h2>{kind}</h2>
            <p className={`transfer-amount__big${view.tone === 'blue' ? ' is-blue' : ''}${amount && amount.value.length > 4 ? ' is-long' : ''}`}>
              {amount?.value}
              <span>{amount?.unit}</span>
            </p>
            <p className="transfer-amount__note">
              실제로 보내려고 한 돈이에요.
              <br />
              계좌번호는 보여 주지 않아요.
            </p>
          </section>
          <FindAnother onFind={onFind} />
        </div>
      </div>
    </Screen>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function FindAnother({ onFind }: { onFind: (requestNo: string) => void }) {
  const [text, setText] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  return (
    <Panel title="다른 거래 찾기" foot="이 조회는 기록에 남았어요" className="transfers__another">
      <SearchBox
        label="다른 거래의 요청번호"
        placeholder="요청번호"
        value={text}
        onChange={(value) => {
          setText(value);
          setInputError(null);
        }}
        // 보낼 수 없는 값이면 보던 거래를 지우지 않고 안내만 한다
        onSubmit={() => {
          const error = requestNoError(text);
          setInputError(error);
          if (!error) onFind(text);
        }}
        error={inputError}
      />
      <p className="transfers__exact">끝까지 똑같은 번호만 찾아요.</p>
    </Panel>
  );
}
