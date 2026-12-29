/**
 * The library's side of each shadcn/ui page, by the same name as in `pairs.ts`. The components are the library's own, fetched
 * as a site gets them (`kit.ts`). Only their use is written here, with the page's words.
 */
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle, DrawerTrigger } from '@/components/ui/drawer';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Menubar, MenubarContent, MenubarItem, MenubarMenu, MenubarSeparator, MenubarTrigger } from '@/components/ui/menubar';
import { NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuTrigger, navigationMenuTriggerStyle } from '@/components/ui/navigation-menu';
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Toaster } from '@/components/ui/sonner';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Toggle } from '@/components/ui/toggle';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { ReactNode } from 'react';
import { toast } from 'sonner';

type Words = Readonly<Record<string, string>>;
type Page = (words: Words) => ReactNode;

const Line = ({ children }: { children: ReactNode }): ReactNode => <div className="flex flex-wrap items-center gap-2">{children}</div>;

export const pages: Readonly<Record<string, Page>> = {
  'shadcn-accordion': w => (
    <Accordion type="single" collapsible>
      <AccordionItem value="one"><AccordionTrigger>{w.first}</AccordionTrigger><AccordionContent>{w.firstBody}</AccordionContent></AccordionItem>
      <AccordionItem value="two"><AccordionTrigger>{w.second}</AccordionTrigger><AccordionContent>{w.secondBody}</AccordionContent></AccordionItem>
    </Accordion>
  ),
  'shadcn-alert': w => <Alert><AlertTitle>{w.title}</AlertTitle><AlertDescription>{w.about}</AlertDescription></Alert>,
  'shadcn-alert-dialog': w => (
    <AlertDialog>
      <AlertDialogTrigger asChild><Button variant="outline">{w.open}</Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{w.title}</AlertDialogTitle><AlertDialogDescription>{w.about}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>{w.no}</AlertDialogCancel><AlertDialogAction>{w.yes}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ),
  'shadcn-badge': w => <Line><Badge>{w.default}</Badge><Badge variant="secondary">{w.secondary}</Badge><Badge variant="destructive">{w.destructive}</Badge><Badge variant="outline">{w.outline}</Badge></Line>,
  'shadcn-breadcrumb': w => (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem><BreadcrumbLink href="#">{w.home}</BreadcrumbLink></BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem><BreadcrumbLink href="#">{w.docs}</BreadcrumbLink></BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem><BreadcrumbPage>{w.page}</BreadcrumbPage></BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  ),
  'shadcn-button': w => <Line><Button>{w.default}</Button><Button variant="secondary">{w.secondary}</Button><Button variant="outline">{w.outline}</Button><Button variant="ghost">{w.ghost}</Button><Button variant="destructive">{w.destructive}</Button></Line>,
  'shadcn-card': w => (
    <Card className="max-w-sm">
      <CardHeader><CardTitle>{w.title}</CardTitle><CardDescription>{w.about}</CardDescription></CardHeader>
      <CardContent><p>{w.body}</p></CardContent>
      <CardFooter><Button>{w.act}</Button></CardFooter>
    </Card>
  ),
  'shadcn-checkbox': w => <div className="flex items-center gap-2"><Checkbox id="news" /><Label htmlFor="news">{w.agree}</Label></div>,
  'shadcn-dialog': w => (
    <Dialog>
      <DialogTrigger asChild><Button variant="outline">{w.open}</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{w.title}</DialogTitle><DialogDescription>{w.about}</DialogDescription></DialogHeader>
        <div className="grid gap-3"><Label htmlFor="name">{w.name}</Label><Input id="name" /></div>
        <DialogFooter><Button>{w.save}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  'shadcn-drawer': w => (
    <Drawer>
      <DrawerTrigger asChild><Button variant="outline">{w.open}</Button></DrawerTrigger>
      <DrawerContent>
        <DrawerHeader><DrawerTitle>{w.title}</DrawerTitle><DrawerDescription>{w.about}</DrawerDescription></DrawerHeader>
        <DrawerFooter><Button>{w.save}</Button><DrawerClose asChild><Button variant="outline">{w.cancel}</Button></DrawerClose></DrawerFooter>
      </DrawerContent>
    </Drawer>
  ),
  'shadcn-dropdown-menu': w => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="outline">{w.open}</Button></DropdownMenuTrigger>
      <DropdownMenuContent><DropdownMenuItem>{w.copy}</DropdownMenuItem><DropdownMenuItem>{w.rename}</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem>{w.remove}</DropdownMenuItem></DropdownMenuContent>
    </DropdownMenu>
  ),
  'shadcn-input': w => <div className="grid max-w-sm gap-3"><Label htmlFor="email">{w.label}</Label><Input id="email" type="email" placeholder={w.hint} /></div>,
  'shadcn-menubar': w => (
    <Menubar className="w-fit" aria-label={w.label}>
      <MenubarMenu><MenubarTrigger>{w.file}</MenubarTrigger><MenubarContent><MenubarItem>{w.open}</MenubarItem><MenubarSeparator /><MenubarItem>{w.print}</MenubarItem></MenubarContent></MenubarMenu>
      <MenubarMenu><MenubarTrigger>{w.edit}</MenubarTrigger><MenubarContent><MenubarItem>{w.undo}</MenubarItem></MenubarContent></MenubarMenu>
    </Menubar>
  ),
  'shadcn-navigation-menu': w => (
    <NavigationMenu viewport={false} aria-label={w.label}>
      <NavigationMenuList>
        <NavigationMenuItem><NavigationMenuTrigger>{w.start}</NavigationMenuTrigger><NavigationMenuContent><NavigationMenuLink href="#">{w.first}</NavigationMenuLink><NavigationMenuLink href="#">{w.second}</NavigationMenuLink></NavigationMenuContent></NavigationMenuItem>
        <NavigationMenuItem><NavigationMenuLink href="#" className={navigationMenuTriggerStyle()}>{w.docs}</NavigationMenuLink></NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  ),
  'shadcn-pagination': w => (
    <Pagination aria-label={w.label} className="justify-start">
      <PaginationContent>
        <PaginationItem><PaginationPrevious href="#" /></PaginationItem>
        <PaginationItem><PaginationLink href="#">{w.one}</PaginationLink></PaginationItem>
        <PaginationItem><PaginationLink href="#" isActive>{w.two}</PaginationLink></PaginationItem>
        <PaginationItem><PaginationLink href="#">{w.three}</PaginationLink></PaginationItem>
        <PaginationItem><PaginationNext href="#" /></PaginationItem>
      </PaginationContent>
    </Pagination>
  ),
  'shadcn-popover': w => <Popover><PopoverTrigger asChild><Button variant="outline">{w.open}</Button></PopoverTrigger><PopoverContent align="start"><p>{w.note}</p></PopoverContent></Popover>,
  'shadcn-radio-group': w => (
    <RadioGroup defaultValue="small" aria-label={w.label}>
      {['small', 'medium', 'large'].map(value => <div key={value} className="flex items-center gap-2"><RadioGroupItem value={value} id={value} /><Label htmlFor={value}>{w[value]}</Label></div>)}
    </RadioGroup>
  ),
  'shadcn-select': w => (
    <Select>
      <SelectTrigger className="w-[180px]" aria-label={w.label}><SelectValue placeholder={w.placeholder} /></SelectTrigger>
      <SelectContent>{['apple', 'banana', 'cherry'].map(value => <SelectItem key={value} value={value}>{w[value]}</SelectItem>)}</SelectContent>
    </Select>
  ),
  'shadcn-sheet': w => (
    <Sheet>
      <SheetTrigger asChild><Button variant="outline">{w.open}</Button></SheetTrigger>
      <SheetContent>
        <SheetHeader><SheetTitle>{w.title}</SheetTitle><SheetDescription>{w.about}</SheetDescription></SheetHeader>
        <div className="grid gap-3 px-4"><Label htmlFor="name">{w.name}</Label><Input id="name" /></div>
        <SheetFooter><Button>{w.save}</Button></SheetFooter>
      </SheetContent>
    </Sheet>
  ),
  'shadcn-sonner': w => <><Button variant="outline" onClick={() => toast(w.note, { action: { label: w.undo, onClick: () => {} } })}>{w.open}</Button><Toaster theme="light" /></>,
  'shadcn-switch': w => <div className="flex items-center gap-2"><Switch id="quiet" /><Label htmlFor="quiet">{w.quiet}</Label></div>,
  'shadcn-tabs': w => (
    <Tabs defaultValue="account">
      <TabsList aria-label={w.label}><TabsTrigger value="account">{w.account}</TabsTrigger><TabsTrigger value="team">{w.team}</TabsTrigger></TabsList>
      <TabsContent value="account">{w.accountBody}</TabsContent>
      <TabsContent value="team">{w.teamBody}</TabsContent>
    </Tabs>
  ),
  'shadcn-toggle': w => <Toggle>{w.bold}</Toggle>,
  'shadcn-tooltip': w => <TooltipProvider><Tooltip><TooltipTrigger asChild><Button variant="outline">{w.open}</Button></TooltipTrigger><TooltipContent><p>{w.tip}</p></TooltipContent></Tooltip></TooltipProvider>,
};
