"use client";

import React from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  AiBrain01Icon,
  AlertCircleIcon,
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  Award01Icon,
  BarChartIcon,
  BookOpen01Icon,
  Briefcase01Icon,
  Building02Icon,
  Calendar03Icon,
  Cancel01Icon,
  CancelCircleIcon,
  CheckListIcon,
  CheckmarkCircle02Icon,
  ClipboardIcon,
  Clock01Icon,
  Copy01Icon,
  DashboardSquare01Icon,
  Delete02Icon,
  Download01Icon,
  EyeIcon,
  File02Icon,
  FileValidationIcon,
  FilterIcon,
  Flag01Icon,
  HelpCircleIcon,
  InformationCircleIcon,
  Key01Icon,
  Loading03Icon,
  LockPasswordIcon,
  Logout01Icon,
  Mail01Icon,
  MailValidation01Icon,
  Menu01Icon,
  Moon02Icon,
  PencilEdit02Icon,
  PlayIcon,
  PlusSignIcon,
  RefreshIcon,
  Search01Icon,
  SentIcon,
  Settings01Icon,
  Shield01Icon,
  SparklesIcon,
  StopIcon,
  Sun03Icon,
  Target01Icon,
  Tick02Icon,
  Upload01Icon,
  UserCheck01Icon,
  UserGroupIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";

export type AppIconProps = {
  className?: string;
  strokeWidth?: number;
};

function makeIcon(icon: IconSvgElement, displayName: string) {
  const IconComponent: React.FC<AppIconProps> = ({
    className,
    strokeWidth = 1.75,
  }) => (
    <HugeiconsIcon
      icon={icon}
      strokeWidth={strokeWidth}
      className={cn("h-4 w-4 shrink-0", className)}
      aria-hidden="true"
    />
  );
  IconComponent.displayName = displayName;
  return IconComponent;
}

export const IconAlert = makeIcon(AlertCircleIcon, "IconAlert");
export const IconArrowDown = makeIcon(ArrowDown01Icon, "IconArrowDown");
export const IconArrowLeft = makeIcon(ArrowLeft01Icon, "IconArrowLeft");
export const IconArrowRight = makeIcon(ArrowRight01Icon, "IconArrowRight");
export const IconArrowUpRight = makeIcon(ArrowUpRight01Icon, "IconArrowUpRight");
export const IconAward = makeIcon(Award01Icon, "IconAward");
export const IconBarChart = makeIcon(BarChartIcon, "IconBarChart");
export const IconBook = makeIcon(BookOpen01Icon, "IconBook");
export const IconBrain = makeIcon(AiBrain01Icon, "IconBrain");
export const IconBriefcase = makeIcon(Briefcase01Icon, "IconBriefcase");
export const IconBuilding = makeIcon(Building02Icon, "IconBuilding");
export const IconCalendar = makeIcon(Calendar03Icon, "IconCalendar");
export const IconCancel = makeIcon(Cancel01Icon, "IconCancel");
export const IconCancelCircle = makeIcon(CancelCircleIcon, "IconCancelCircle");
export const IconCheck = makeIcon(Tick02Icon, "IconCheck");
export const IconCheckCircle = makeIcon(CheckmarkCircle02Icon, "IconCheckCircle");
export const IconCheckList = makeIcon(CheckListIcon, "IconCheckList");
export const IconClipboard = makeIcon(ClipboardIcon, "IconClipboard");
export const IconClock = makeIcon(Clock01Icon, "IconClock");
export const IconCopy = makeIcon(Copy01Icon, "IconCopy");
export const IconDashboard = makeIcon(DashboardSquare01Icon, "IconDashboard");
export const IconDelete = makeIcon(Delete02Icon, "IconDelete");
export const IconDownload = makeIcon(Download01Icon, "IconDownload");
export const IconEdit = makeIcon(PencilEdit02Icon, "IconEdit");
export const IconEye = makeIcon(EyeIcon, "IconEye");
export const IconFile = makeIcon(File02Icon, "IconFile");
export const IconFileCheck = makeIcon(FileValidationIcon, "IconFileCheck");
export const IconFilter = makeIcon(FilterIcon, "IconFilter");
export const IconFlag = makeIcon(Flag01Icon, "IconFlag");
export const IconHelp = makeIcon(HelpCircleIcon, "IconHelp");
export const IconInfo = makeIcon(InformationCircleIcon, "IconInfo");
export const IconKey = makeIcon(Key01Icon, "IconKey");
export const IconLoader = makeIcon(Loading03Icon, "IconLoader");
export const IconLock = makeIcon(LockPasswordIcon, "IconLock");
export const IconLogout = makeIcon(Logout01Icon, "IconLogout");
export const IconMail = makeIcon(Mail01Icon, "IconMail");
export const IconMailVerified = makeIcon(MailValidation01Icon, "IconMailVerified");
export const IconMenu = makeIcon(Menu01Icon, "IconMenu");
export const IconMoon = makeIcon(Moon02Icon, "IconMoon");
export const IconPlay = makeIcon(PlayIcon, "IconPlay");
export const IconPlus = makeIcon(PlusSignIcon, "IconPlus");
export const IconRefresh = makeIcon(RefreshIcon, "IconRefresh");
export const IconSearch = makeIcon(Search01Icon, "IconSearch");
export const IconSend = makeIcon(SentIcon, "IconSend");
export const IconSettings = makeIcon(Settings01Icon, "IconSettings");
export const IconShield = makeIcon(Shield01Icon, "IconShield");
export const IconSparkles = makeIcon(SparklesIcon, "IconSparkles");
export const IconStop = makeIcon(StopIcon, "IconStop");
export const IconSun = makeIcon(Sun03Icon, "IconSun");
export const IconTarget = makeIcon(Target01Icon, "IconTarget");
export const IconUpload = makeIcon(Upload01Icon, "IconUpload");
export const IconUser = makeIcon(UserIcon, "IconUser");
export const IconUserCheck = makeIcon(UserCheck01Icon, "IconUserCheck");
export const IconUsers = makeIcon(UserGroupIcon, "IconUsers");
