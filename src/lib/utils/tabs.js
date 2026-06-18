import {leagueID} from '$lib/utils/leagueInfo';

export const tabs = [
    {
        icon: 'home',
        label: 'Home',
        dest: '/',
        key: 'home',
    },
    {
        icon: 'scoreboard',
        label: 'Schedule',
        nest: true,
        key: 'schedule',
        children: [
            {
                icon: 'sports',
                label: 'Matchups',
                dest: '/matchups',
            },
            {
                icon: 'leaderboard',
                label: 'Standings',
                dest: '/standings',
            },
        ],
    },
    {
        icon: 'groups',
        label: 'Teams',
        nest: true,
        key: 'teams',
        children: [
            {
                icon: 'storage',
                label: 'Rosters',
                dest: '/rosters',
            },
            {
                icon: 'stacked_bar_chart',
                label: 'Power Rankings',
                dest: '/power-rankings',
            },
            {
                icon: 'local_fire_department',
                label: 'Rivalry',
                dest: '/rivalry',
            },
        ],
    },
    {
        icon: 'view_comfy',
        label: 'Drafts',
        nest: true,
        key: 'drafts_group',
        children: [
            {
                icon: 'view_comfy',
                label: 'Drafts',
                dest: '/drafts',
            },
            {
                icon: 'insights',
                label: 'Draft Analytics',
                dest: '/draft-analytics',
            },
        ],
    },
    {
        icon: 'swap_horiz',
        label: 'Trades & Waivers',
        nest: true,
        key: 'trades',
        children: [
            {
                icon: 'swap_horiz',
                label: 'Trades & Waivers',
                dest: '/transactions',
            },
            {
                icon: 'analytics',
                label: 'Trade Review',
                dest: '/trade-review',
            },
        ],
    },
    {
        icon: 'article',
        label: 'Blog',
        dest: '/blog',
        key: 'blog',
    },
    {
        icon: 'menu_book',
        label: 'League Info',
        nest: true,
        key: 'league_info',
        children: [
            {
                icon: 'groups',
                label: 'Managers',
                dest: '/managers',
            },
            {
                icon: 'emoji_events',
                label: 'Trophy Room',
                dest: '/awards',
            },
            {
                icon: 'military_tech',
                label: 'Records',
                dest: '/records',
            },
            {
                icon: 'history_edu',
                label: 'Constitution',
                dest: '/constitution',
            },
            {
                icon: 'lightbulb',
                label: 'Resources',
                dest: '/resources',
            },
            {
                icon: 'sports_football',
                label: 'Go to Sleeper',
                dest: `https://sleeper.app/leagues/${leagueID}`,
            },
        ]
    },
];
