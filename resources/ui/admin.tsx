import { useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import {
    BookOpen,
    Receipt,
    Ticket,
    Gift,
    LogOut,
    Search,
    RefreshCw,
    Plus,
    X,
    ChevronRight,
    ChevronLeft,
    Pencil,
    Trash2,
    ExternalLink,
} from 'lucide-react';
import BynSymbol from './byn-symbol';
import './admin.css';

const root = document.getElementById('admin')!;
const email = root.dataset.email;
const tabs = {
    projects: ['Проекты', BookOpen, 'Название, получатель или ID'],
    invoices: ['Счета', Receipt, 'Номер счёта, ID проекта или промокод'],
    promos: ['Промокоды', Ticket, 'Промокод'],
} as const;
type Tab = keyof typeof tabs;
const statuses = {
    draft: 'Черновик',
    paid: 'Оплачен',
    free: 'Бесплатно',
    pending: 'Ждёт оплаты',
    expired: 'Истёк',
    cancelled: 'Отменён',
    creating: 'Создаётся',
    partial: 'Частичная оплата',
    refunded: 'Возврат',
    unknown: 'Неизвестен',
    active: 'Активен',
    disabled: 'Отключён',
    full: 'Лимит исчерпан',
};
type Project = {
    id: string;
    title: string;
    recipient: string;
    completion: string;
    step: number;
    updated_at: string;
};
type Invoice = {
    id: string;
    project_id: string;
    account_no: string;
    provider_id: string;
    amount_minor: number;
    status: string;
    created_at: string;
    expires_at: string;
    code: string;
};
type Promo = {
    id?: number;
    code: string;
    percent: number;
    use_limit: number | null;
    expires_at: string | null;
    active: boolean;
    used?: number;
    reserved?: number;
    linked_project?: string;
    linked_invoice?: string;
};
type Page = { data: (Project | Invoice | Promo)[]; total: number; last_page: number };
const date = (value: string) =>
    new Date(value).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
function localTime(value: string) {
    const time = new Date(value);
    return new Date(time.getTime() - time.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
async function api(path: string, method = 'GET', data?: object, signal?: AbortSignal) {
    const response = await fetch('/adminpanel/' + path, {
        method,
        signal,
        body: JSON.stringify(data),
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name=csrf-token]')!.content,
        },
    });
    if (!response.ok) {
        if (response.status === 419 || (response.status === 401 && email)) location.reload();
        const error = await response.json().catch(() => ({}));
        throw new Error(
            response.status === 429
                ? 'Слишком много запросов. Попробуйте через минуту.'
                : response.status === 500
                  ? 'Ошибка сервера. Попробуйте ещё раз.'
                  : error.message || 'Не удалось выполнить запрос.',
        );
    }
    return response.status === 204 ? null : response.json();
}
function Badge({ value }: { value: string }) {
    return <span className={'badge ' + value}>{statuses[value] || value}</span>;
}
function Brand() {
    return (
        <strong className="brand">
            <i>
                <Gift size={21} />
            </i>
            Мастер желаний
        </strong>
    );
}
function Login() {
    const [error, setError] = useState('');
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        try {
            await api('login', 'POST', Object.fromEntries(new FormData(event.currentTarget)));
            location.reload();
        } catch (e) {
            setError(e.message);
        }
    }
    return (
        <main className="center">
            <form onSubmit={submit} className="panel">
                <Brand />
                <h1>Вход в панель</h1>
                <label>
                    Электронная почта
                    <input type="email" name="email" autoComplete="username" required />
                </label>
                <label>
                    Пароль
                    <input type="password" name="password" autoComplete="current-password" required />
                </label>
                {error && <p role="alert">{error}</p>}
                <button className="primary">Войти</button>
            </form>
        </main>
    );
}
function PromoForm({ item, close, saved }: { item: Promo; close: () => void; saved: () => void }) {
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const locked = !!(item.linked_invoice || item.linked_project);
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const fields = Object.fromEntries(new FormData(event.currentTarget));
        setBusy(true);
        try {
            await api(item.id ? 'promos/' + item.id : 'promos', item.id ? 'PUT' : 'POST', {
                ...fields,
                active: !!fields.active,
                expires_at: fields.expires_at ? new Date(String(fields.expires_at)).toISOString() : null,
                use_limit: fields.use_limit || null,
            });
            saved();
        } catch (e) {
            setError(e.message);
            setBusy(false);
        }
    }
    return (
        <dialog
            ref={(node) => {
                if (node && !node.open) node.showModal();
            }}
            onCancel={close}
        >
            <form className="panel" onSubmit={submit}>
                <div className="line">
                    <h2>{item.id ? 'Изменить промокод' : 'Новый промокод'}</h2>
                    <button type="button" aria-label="Закрыть" onClick={close}>
                        <X />
                    </button>
                </div>
                <label>
                    Промокод
                    <input required maxLength={64} readOnly={locked} name="code" defaultValue={item.code} />
                </label>
                <label>
                    Скидка, %
                    <input
                        type="number"
                        required
                        min={1}
                        max={100}
                        readOnly={locked}
                        name="percent"
                        defaultValue={item.percent}
                    />
                </label>
                {locked && <small>Код уже применён. Для другой скидки создайте новый.</small>}
                <label>
                    Лимит применений
                    <input
                        type="number"
                        min={1}
                        max={2147483647}
                        name="use_limit"
                        defaultValue={item.use_limit ?? ''}
                        placeholder="Без ограничений"
                    />
                </label>
                <label>
                    Действует до (местное время)
                    <input
                        type="datetime-local"
                        name="expires_at"
                        defaultValue={item.expires_at ? localTime(item.expires_at) : ''}
                    />
                </label>
                <label className="check">
                    <input type="checkbox" name="active" defaultChecked={item.active} />
                    Активен
                </label>
                {error && <p role="alert">{error}</p>}
                <button disabled={busy} className="primary">
                    Сохранить
                </button>
            </form>
        </dialog>
    );
}

function Admin() {
    const [tab, setTab] = useState<Tab>('projects');
    const [q, search] = useState('');
    const [status, filter] = useState('');
    const [page, go] = useState(1);
    const [version, reload] = useState(0);
    const [result, setResult] = useState<Page | null>(null);
    const [editing, edit] = useState<Promo | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const [promoId, setPromoId] = useState<number>();
    function navigate(next: Tab, query = '', promo?: number) {
        setPromoId(promo);
        setTab(next);
        search(query);
        filter('');
        go(1);
        setNotice('');
    }
    useEffect(() => {
        const controller = new AbortController();
        setResult(null);
        setError('');
        const timer = setTimeout(() => {
            api(
                tab +
                    '?' +
                    new URLSearchParams({
                        page: String(page),
                        q,
                        status,
                        ...(promoId ? { promo: String(promoId) } : {}),
                    }),
                'GET',
                undefined,
                controller.signal,
            )
                .then((data) => {
                    if (!controller.signal.aborted) {
                        if (page > data.last_page) go(data.last_page);
                        else setResult(data);
                    }
                })
                .catch((e) => {
                    if (!controller.signal.aborted) setError(e.message);
                });
        }, 200);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [tab, q, status, page, version, promoId]);
    async function action(path: string, method = 'POST') {
        setBusy(true);
        setNotice('');
        setError('');
        try {
            await api(path, method);
            if (path === 'logout') return location.reload();
            setNotice(
                method === 'DELETE'
                    ? path.startsWith('promos/')
                        ? 'Промокод удалён'
                        : 'Проект удалён'
                    : 'Статус проверен в ExpressPay',
            );
            reload((v) => v + 1);
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    function project(row: Project) {
        return (
            <tr key={row.id}>
                <td>
                    <b>{row.title || 'Без названия'}</b>
                    <small>{row.recipient}</small>
                    <small>{row.id}</small>
                </td>
                <td>
                    <Badge value={row.completion || 'draft'} />
                </td>
                <td data-step="">{row.step}</td>
                <td>{date(row.updated_at)}</td>
                <td>
                    <div className="actions">
                        <button onClick={() => navigate('invoices', row.id)}>Счета</button>
                        <a
                            title="Открыть проект"
                            href={'/projects/' + row.id}
                            target="_blank"
                            rel="noreferrer"
                        >
                            <ExternalLink />
                        </a>
                        {!row.completion && (
                            <button
                                className="danger"
                                title="Удалить черновик"
                                disabled={busy}
                                onClick={() => {
                                    if (
                                        confirm(
                                            'Удалить проект «' +
                                                row.title +
                                                '»? Восстановить его не получится.',
                                        )
                                    )
                                        action('projects/' + row.id, 'DELETE');
                                }}
                            >
                                <Trash2 />
                            </button>
                        )}
                    </div>
                </td>
            </tr>
        );
    }
    function invoice(row: Invoice) {
        return (
            <tr key={row.id}>
                <td>
                    <b>{row.status === 'free' ? 'Без оплаты' : row.account_no}</b>
                    <small>{row.id}</small>
                    {row.provider_id && <small>ExpressPay № {row.provider_id}</small>}
                    <button className="link" onClick={() => navigate('projects', row.project_id)}>
                        Проект {row.project_id.slice(0, 8)} ↗
                    </button>
                </td>
                <td>
                    <Badge value={row.status} />
                </td>
                <td>
                    <b>
                        {(row.amount_minor / 100).toFixed(2)} <BynSymbol />
                    </b>
                    <small>{row.code}</small>
                </td>
                <td>
                    {date(row.created_at)}
                    {row.status === 'pending' && <small>До {date(row.expires_at)}</small>}
                </td>
                <td>
                    {['pending', 'partial', 'unknown'].includes(row.status) && (
                        <button disabled={busy} onClick={() => action('invoices/' + row.id + '/refresh')}>
                            <RefreshCw />
                            Проверить
                        </button>
                    )}
                </td>
            </tr>
        );
    }
    function promo(row: Promo) {
        const state = !row.active
            ? 'disabled'
            : row.expires_at && Date.parse(row.expires_at) <= Date.now()
              ? 'expired'
              : row.use_limit && row.reserved >= row.use_limit
                ? 'full'
                : 'active';
        return (
            <tr key={row.id}>
                <td>
                    <b>{row.code}</b>
                    <small>Скидка {row.percent}%</small>
                </td>
                <td>
                    <Badge value={state} />
                </td>
                <td>
                    {row.used} из {row.use_limit ?? '∞'}
                    <small>В резерве {row.reserved - row.used}</small>
                </td>
                <td>{row.expires_at ? date(row.expires_at) : 'Бессрочно'}</td>
                <td>
                    <div className="actions">
                        <button onClick={() => navigate('invoices', row.code, row.id)}>Счета</button>
                        <button title="Изменить" onClick={() => edit(row)}>
                            <Pencil />
                        </button>
                        {!row.linked_project && !row.linked_invoice && (
                            <button
                                className="danger"
                                title="Удалить промокод"
                                disabled={busy}
                                onClick={() => {
                                    if (confirm('Удалить промокод ' + row.code + '?'))
                                        action('promos/' + row.id, 'DELETE');
                                }}
                            >
                                <Trash2 />
                            </button>
                        )}
                    </div>
                </td>
            </tr>
        );
    }
    const headers = {
        projects: ['Проект', 'Статус', 'Шаг', 'Изменён'],
        invoices: ['Счёт', 'Статус', 'Сумма', 'Создан'],
        promos: ['Промокод', 'Статус', 'Использовано', 'Действует до'],
    };
    return (
        <>
            <header>
                <Brand />
                <div className="actions">
                    <span>{email}</span>
                    <button disabled={busy} onClick={() => action('logout')}>
                        <LogOut />
                        Выйти
                    </button>
                </div>
            </header>
            <main>
                <nav>
                    {(Object.keys(tabs) as Tab[]).map((key) => {
                        const [title, Icon] = tabs[key];
                        return (
                            <button key={key} aria-pressed={key === tab} onClick={() => navigate(key)}>
                                <Icon />
                                {title}
                            </button>
                        );
                    })}
                </nav>
                <div className="line">
                    <h1>
                        {tabs[tab][0]} <span>{result?.total}</span>
                    </h1>
                    {tab === 'promos' && (
                        <button
                            className="primary"
                            onClick={() =>
                                edit({
                                    code: '',
                                    percent: 10,
                                    active: true,
                                    expires_at: null,
                                    use_limit: null,
                                })
                            }
                        >
                            <Plus />
                            Создать
                        </button>
                    )}
                </div>
                <section>
                    <div className="tools">
                        <label className="search">
                            <Search />
                            <input
                                aria-label="Поиск"
                                type="search"
                                maxLength={100}
                                value={q}
                                onChange={(e) => {
                                    setPromoId(undefined);
                                    search(e.target.value);
                                    go(1);
                                    setNotice('');
                                }}
                                placeholder={tabs[tab][2]}
                            />
                        </label>
                        {tab !== 'promos' && (
                            <select
                                aria-label="Статус"
                                value={status}
                                onChange={(e) => {
                                    filter(e.target.value);
                                    go(1);
                                    setNotice('');
                                }}
                            >
                                <option value="">Все статусы</option>
                                {(tab === 'projects'
                                    ? ['draft', 'paid', 'free']
                                    : [
                                          'pending',
                                          'paid',
                                          'free',
                                          'partial',
                                          'expired',
                                          'cancelled',
                                          'refunded',
                                          'creating',
                                          'unknown',
                                      ]
                                ).map((key) => (
                                    <option value={key} key={key}>
                                        {statuses[key]}
                                    </option>
                                ))}
                            </select>
                        )}
                        <button
                            title="Обновить список"
                            onClick={() => {
                                reload((v) => v + 1);
                                setNotice('');
                            }}
                        >
                            <RefreshCw />
                        </button>
                    </div>
                    {error && <p role="alert">{error}</p>}
                    {notice && <p role="status">{notice}</p>}
                    {result?.data.length ? (
                        <>
                            <div className="scroll">
                                <table>
                                    <thead>
                                        <tr>
                                            {headers[tab].map((h) => (
                                                <th key={h}>{h}</th>
                                            ))}
                                            <th />
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {result.data.map((row) =>
                                            'percent' in row
                                                ? promo(row)
                                                : 'account_no' in row
                                                  ? invoice(row)
                                                  : project(row),
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            <footer>
                                <button aria-label="Назад" disabled={page <= 1} onClick={() => go(page - 1)}>
                                    <ChevronLeft />
                                </button>
                                {page} из {result.last_page}
                                <button
                                    aria-label="Далее"
                                    disabled={page >= result.last_page}
                                    onClick={() => go(page + 1)}
                                >
                                    <ChevronRight />
                                </button>
                            </footer>
                        </>
                    ) : (
                        !error && <p className="empty">{result ? 'Ничего не найдено' : 'Загрузка…'}</p>
                    )}
                </section>
            </main>
            {editing && (
                <PromoForm
                    item={editing}
                    close={() => edit(null)}
                    saved={() => {
                        edit(null);
                        navigate('promos');
                        reload((v) => v + 1);
                        setNotice('Промокод сохранён');
                    }}
                />
            )}
        </>
    );
}
createRoot(root).render(email ? <Admin /> : <Login />);
