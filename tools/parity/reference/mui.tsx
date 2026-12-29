/** The library's side of each MUI and MUI X page, by the same name as in `pairs.ts`, in its default light theme. */
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Avatar from '@mui/material/Avatar';
import BottomNavigation from '@mui/material/BottomNavigation';
import BottomNavigationAction from '@mui/material/BottomNavigationAction';
import Breadcrumbs from '@mui/material/Breadcrumbs';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Drawer from '@mui/material/Drawer';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import InputLabel from '@mui/material/InputLabel';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Pagination from '@mui/material/Pagination';
import Popover from '@mui/material/Popover';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Select from '@mui/material/Select';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { DataGrid } from '@mui/x-data-grid';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { GRID_COLUMNS, GRID_ROWS } from '../pairs';

type Words = Readonly<Record<string, string>>;
type Page = (words: Words) => ReactNode;

/** A button and what it opens: `show` gets whether it is open, the button it hangs from and a way to close it. */
const Opens = ({ words, variant, show }: { words: Words; variant?: 'text' | 'contained' | 'outlined'; show: (open: boolean, from: HTMLElement | null, close: () => void) => ReactNode }): ReactNode => {
  const [from, setFrom] = useState<HTMLElement | null>(null);
  return <><Button variant={variant ?? 'text'} onClick={event => setFrom(event.currentTarget)}>{words.open}</Button>{show(from !== null, from, () => setFrom(null))}</>;
};

const Kept = <T,>({ start, children }: { start: T; children: (value: T, set: (value: T) => void) => ReactNode }): ReactNode => {
  const [value, set] = useState(start);
  return children(value, set);
};

export const pages: Readonly<Record<string, Page>> = {
  'mui-accordion': w => (
    <div>
      <Accordion><AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography component="span">{w.first}</Typography></AccordionSummary><AccordionDetails>{w.firstBody}</AccordionDetails></Accordion>
      <Accordion><AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography component="span">{w.second}</Typography></AccordionSummary><AccordionDetails>{w.secondBody}</AccordionDetails></Accordion>
    </div>
  ),
  'mui-alert': w => <Alert severity="info"><AlertTitle>{w.title}</AlertTitle>{w.about}</Alert>,
  'mui-avatar': w => <Avatar aria-label={w.person}>{w.letters}</Avatar>,
  'mui-bottom-navigation': w => <Kept start={0}>{(value, set) => <BottomNavigation showLabels value={value} onChange={(_, next: number) => set(next)} sx={{ width: 'fit-content' }}><BottomNavigationAction label={w.recent} /><BottomNavigationAction label={w.saved} /><BottomNavigationAction label={w.near} /></BottomNavigation>}</Kept>,
  'mui-breadcrumb': w => <Breadcrumbs aria-label={w.label}><Link underline="hover" color="inherit" href="#">{w.home}</Link><Link underline="hover" color="inherit" href="#">{w.docs}</Link><Typography sx={{ color: 'text.primary' }}>{w.page}</Typography></Breadcrumbs>,
  'mui-button': w => <Stack direction="row" spacing={1}><Button>{w.text}</Button><Button variant="contained">{w.contained}</Button><Button variant="outlined">{w.outlined}</Button></Stack>,
  'mui-checkbox': w => <FormControlLabel control={<Checkbox />} label={w.agree} />,
  'mui-chip': w => <Stack direction="row" spacing={1}><Chip label={w.filled} /><Chip label={w.outlined} variant="outlined" /></Stack>,
  'mui-dialog': w => (
    <Opens words={w} variant="outlined" show={(open, _from, close) => (
      <Dialog open={open} onClose={close} aria-labelledby="leave" aria-describedby="about">
        <DialogTitle id="leave">{w.title}</DialogTitle>
        <DialogContent><DialogContentText id="about">{w.about}</DialogContentText></DialogContent>
        <DialogActions><Button onClick={close}>{w.no}</Button><Button onClick={close}>{w.yes}</Button></DialogActions>
      </Dialog>
    )} />
  ),
  'mui-drawer': w => (
    <Opens words={w} show={(open, _from, close) => (
      <Drawer open={open} onClose={close} slotProps={{ paper: { 'aria-label': w.label } }}>
        <List sx={{ width: 250 }}>{[w.inbox, w.sent].map(name => <ListItem key={name} disablePadding><ListItemButton><ListItemText primary={name} /></ListItemButton></ListItem>)}</List>
      </Drawer>
    )} />
  ),
  'mui-menu': w => <Opens words={w} show={(open, from, close) => <Menu open={open} anchorEl={from} onClose={close}>{[w.copy, w.rename, w.remove].map(name => <MenuItem key={name} onClick={close}>{name}</MenuItem>)}</Menu>} />,
  'mui-pagination': w => <Pagination aria-label={w.label} count={3} defaultPage={2} />,
  'mui-popover': w => <Opens words={w} variant="contained" show={(open, from, close) => <Popover open={open} anchorEl={from} onClose={close} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}><Typography sx={{ p: 2 }}>{w.note}</Typography></Popover>} />,
  'mui-radio-group': w => (
    <FormControl><FormLabel id="size">{w.label}</FormLabel>
      <RadioGroup aria-labelledby="size" defaultValue="small" name="size">{['small', 'medium', 'large'].map(value => <FormControlLabel key={value} value={value} control={<Radio />} label={w[value]} />)}</RadioGroup>
    </FormControl>
  ),
  'mui-select': w => (
    <FormControl sx={{ width: 195 }}><InputLabel id="fruit">{w.label}</InputLabel>
      <Select labelId="fruit" label={w.label} defaultValue="" IconComponent={ArrowDropDownIcon}>{['apple', 'banana', 'cherry'].map(value => <MenuItem key={value} value={value}>{w[value]}</MenuItem>)}</Select>
    </FormControl>
  ),
  'mui-snackbar': w => <Opens words={w} show={(open, _from, close) => <Snackbar open={open} autoHideDuration={6000} onClose={close} message={w.note} action={<Button color="secondary" size="small" onClick={close}>{w.undo}</Button>} />} />,
  'mui-switch': w => <FormControlLabel control={<Switch />} label={w.quiet} />,
  'mui-tabs': w => <Kept start={0}>{(value, set) => <div><Tabs value={value} onChange={(_, next: number) => set(next)} aria-label={w.label}><Tab label={w.account} id="tab-0" aria-controls="panel-0" /><Tab label={w.team} id="tab-1" aria-controls="panel-1" /></Tabs>{[w.accountBody, w.teamBody].map((body, at) => <div key={body} role="tabpanel" id={`panel-${at}`} aria-labelledby={`tab-${at}`} hidden={value !== at}><Typography>{body}</Typography></div>)}</div>}</Kept>,
  'mui-text-field': w => <TextField label={w.label} type="email" variant="outlined" sx={{ width: 195 }} />,
  'mui-toggle-button': w => <Kept start="small">{(value, set) => <ToggleButtonGroup exclusive value={value} onChange={(_, next: string | null) => next !== null && set(next)} aria-label={w.label}>{['small', 'medium', 'large'].map(name => <ToggleButton key={name} value={name}>{w[name]}</ToggleButton>)}</ToggleButtonGroup>}</Kept>,
  'mui-tooltip': w => <Tooltip title={w.tip}><Button>{w.open}</Button></Tooltip>,
  'muix-data-grid-composed': w => (
    <div style={{ height: 320 }}>
      <DataGrid
        aria-label={w.caption}
        checkboxSelection
        columns={GRID_COLUMNS.map(column => ({ field: column.key, headerName: column.label, ...(column.key === 'total' ? { type: 'number' as const } : {}) }))}
        rows={GRID_ROWS.map(({ key, cells }) => ({ id: key, order: cells[0], who: cells[1], total: cells[2] }))}
        initialState={{ pagination: { paginationModel: { pageSize: 5 } } }}
        pageSizeOptions={[5]}
      />
    </div>
  ),
};
