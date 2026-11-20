import {
  BookmarkSimple,
  ClockCounterClockwise,
  FilmSlate,
  FilmStrip,
  Gear,
  House,
  MagnifyingGlass,
  Sparkle,
  TelevisionSimple,
  UserCircle,
} from "@phosphor-icons/react";
import { Brand } from "./brand";

const navigationItems = [
  { label: "Trang chủ", icon: House },
  { label: "Phim bộ", icon: TelevisionSimple },
  { label: "Phim lẻ", icon: FilmStrip },
  { label: "Hoạt hình", icon: Sparkle },
  { label: "Vietsub", icon: FilmSlate },
  { label: "Xem sau", icon: BookmarkSimple },
  { label: "Lịch sử", icon: ClockCounterClockwise },
];

type TopNavigationProps = {
  onAction: (label: string) => void;
};

export function TopNavigation({ onAction }: TopNavigationProps) {
  return (
    <header className="topbar">
      <div className="topbar__left">
        <Brand />
      </div>

      <nav className="topbar__center" aria-label="Điều hướng chính">
        <div className="topbar__capsule">
          {navigationItems.map((item, index) => {
            const Icon = item.icon;
            const isActive = index === 0;
            return (
              <button
                key={item.label}
                type="button"
                className={isActive ? "nav-button nav-button--active" : "nav-button"}
                data-tv-focusable="true"
                data-tv-focus-default={isActive ? "true" : undefined}
                data-focus-id={`nav-${index}`}
                data-focus-row="0"
                onClick={() => onAction(item.label)}
              >
                <Icon
                  weight={isActive ? "fill" : "regular"}
                  className="nav-button__icon"
                  aria-hidden="true"
                />
                <span className="nav-button__label">{item.label}</span>
                {isActive && <span className="nav-button__indicator" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </nav>

      <div className="topbar__right">
        <button
          type="button"
          className="icon-button"
          aria-label="Tìm kiếm"
          data-tv-focusable="true"
          data-focus-id="nav-search"
          data-focus-row="0"
          onClick={() => onAction("Tìm kiếm")}
        >
          <MagnifyingGlass weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Cài đặt"
          data-tv-focusable="true"
          data-focus-id="nav-settings"
          data-focus-row="0"
          onClick={() => onAction("Cài đặt")}
        >
          <Gear weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Thiết bị đang phát"
          data-tv-focusable="true"
          data-focus-id="nav-device"
          data-focus-row="0"
          onClick={() => onAction("Thiết bị")}
        >
          <TelevisionSimple weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button icon-button--avatar"
          aria-label="Tài khoản cá nhân"
          data-tv-focusable="true"
          data-focus-id="nav-profile"
          data-focus-row="0"
          onClick={() => onAction("Tài khoản")}
        >
          <UserCircle weight="fill" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
