interface HeaderProps {
  current: string;
  onNavigate: (screen: string) => void;
}

const links = ['pricing', 'team', 'settings'];

export function Header({ current, onNavigate }: HeaderProps) {
  return (
    <div className="header">
      <img src="/img/plansy-logo.png" className="header-logo" width={96} />
      <div className="header-links">
        {links.map((link) => (
          <span
            key={link}
            className={current === link ? 'header-link header-link--on' : 'header-link'}
            style={{ color: current === link ? '#1a73e8' : '#444' }}
            onClick={() => onNavigate(link)}
          >
            {link}
          </span>
        ))}
      </div>
      <a className="btn btn-outline" href="/login">
        Log in
      </a>
      <div className="nav-cta" onClick={() => onNavigate('signup')}>
        Start free trial
      </div>
    </div>
  );
}
