import CssBaseline from '@mui/material/CssBaseline';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { draw } from './draw';
import { pages } from './mui';

draw(pages, page => <ThemeProvider theme={createTheme()}><CssBaseline />{page}</ThemeProvider>);
