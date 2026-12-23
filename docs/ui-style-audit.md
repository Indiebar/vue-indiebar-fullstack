# Проверка единообразия интерфейса

## Порядок работы

Приоритет имеет `UI_COMPONENT_STYLES.md`. Сверять изменённую разметку с указанными там
образцами, включая свойства, подписи, отступы, токены и состояния. Использовать существующие
общие настройки. При отсутствии правила согласовать оформление до изменения. Проверка по коду
не подтверждает визуальное совпадение в браузере.

## Первичная инвентаризация

Поиск по `apps/web/app` обнаружил 79 файлов с `Message`, 32 с `Tag`, 57 с `FloatLabel`,
26 с `Dialog` и 6 с `DatePicker`. Это количество файлов для последующей сверки, а не число
нарушений. Наличие компонента само по себе не означает расхождение.

Первая сверка охватывает `VenueWorkTasks.vue` и образец `VenueChecklistEditorDialog.vue`.
Предупреждение об отсутствии смены в форме задачи приведено к `size="small"` и
`compactMessagePt`, как остальные сообщения формы. Проверены свойства размера и текста.

## Последовательность

1. Сообщения. Сверить размеры, `compactMessagePt`, расположение и отступы по сценарию.
2. Даты и время. Сверить `FloatLabel`, формат, ввод, очистку и `TimePicker` с правилами.
3. Чипы. Сверить `Tag` с `TeamMembersTable.vue`, учитывая смысловые цвета статусов.
4. Поля и диалоги. Сверить подписи, размеры, кнопки закрытия и отступы с
   `VenueChecklistEditorDialog.vue` и `TeamMemberEditorDrawer.vue`.

Каждую группу проверять отдельно. Исправлять только подтверждённые расхождения и записывать
файлы и причины исключений. Сценарные различия сохранять. Остальные файлы требуют сверки.

## Первая группа сообщений

По правилу `Message` сверены `VenueWorkTasks.vue`, `ProductExportProgressDialog.vue`,
`ArchiveActionButton.vue` и `AccountProfilePanel.vue`. Для предупреждения назначения и сообщений
экспорта, архива и профиля добавлены `size="small"` и `compactMessagePt` по образцу
`VenueChecklistEditor.vue`. Сохранены уровни важности и сценарные отступы.

Поиск открывающих тегов `Message` без `:pt` после этой группы нашёл 83 вхождения в 33 файлах до
исключений. Поиск приблизительный, выражения внутри атрибутов могут влиять на подсчёт. Часть сообщений
многострочная или содержит особую компоновку. Требуется ручная
сверка каждого сценария. Постоянные баннеры сети и обновления PWA сохраняют собственную компоновку.
Даты, чипы, поля и диалоги остаются в очереди. Визуальная проверка не выполнялась.

## Даты, поля и диалоги

Поиск `DatePicker` охватил `TimePicker.vue`, `TeamAnnouncementDialog.vue`,
`VenueWorkTasks.vue`, `ScheduleScreen.vue`, `TeamTerminationPanel.vue` и `HistoryScreen.vue`.
Сверены формат, размер, подписи и свойства ввода с `TeamTerminationPanel.vue`. В форме задач
добавлены иконка, очистка и запрет ручного ввода. В истории сохранён диапазон и панель кнопок.
Время остаётся в `TimePicker.vue` с шагом 5 минут.

В `VenueWorkTasks.vue` форма использует стандартный размер Dialog и скругление кнопки закрытия
по `VenueChecklistEditorDialog.vue`. Проверены подписи `FloatLabel` и отступы группы.
Полная сверка остальных полей и диалогов остаётся отдельной группой.

## Чипы

В `TeamTerminationPanel.vue` и `AccountProfilePanel.vue` добавлены компактные настройки
нейтральных чипов по `TeamMembersTable.vue`. Общие параметры вынесены в
`apps/web/app/utils/primevue-tag.ts`. В остальных экранах требуется проверить назначение и
сценарные исключения. Цвет статуса сохраняется.

## Завершённая сверка сообщений

Проверены разметка и сценарии перечисленных файлов по `VenueChecklistEditorDialog.vue`, `TeamMemberEditorDrawer.vue` и `primevue-message.ts`. Применены `size="small"` и компактная типографика там, где они отсутствовали. Уровни важности, условия отображения и расположение сохранены. Для сетевого баннера, обновления PWA и предупреждения о закрытии компании сохранены постоянное размещение и действия. В графике сохранены ограничения ширины и перенос длинного текста, в поддержке — ширина блока с действиями. У сообщения о смене типографика приведена к общим настройкам. Проверка визуально в браузере не выполнялась.

### Файлы с исправлениями

- `apps/web/app/components/NetworkStatusBanner.vue`
- `apps/web/app/components/entrypoints/PublicEntryPanelContent.vue`
- `apps/web/app/components/entrypoints/PublicEntryScreen.vue`
- `apps/web/app/features/analytics/components/InternalProductAnalyticsScreen.vue`
- `apps/web/app/features/archive/components/ArchiveListScreen.vue`
- `apps/web/app/features/archive/components/ArchiveProductDrawer.vue`
- `apps/web/app/features/archive/components/PermanentDeleteActionButton.vue`
- `apps/web/app/features/cocktails/components/CocktailCardDrawer.vue`
- `apps/web/app/features/cocktails/components/CocktailFormDrawer.vue`
- `apps/web/app/features/cocktails/components/CocktailListScreen.vue`
- `apps/web/app/features/exports/components/ClosureOperationScreen.vue`
- `apps/web/app/features/exports/components/ExportActionButton.vue`
- `apps/web/app/features/exports/components/ProductExportsScreen.vue`
- `apps/web/app/features/garnishes/components/GarnishCardDrawer.vue`
- `apps/web/app/features/garnishes/components/GarnishFormDrawer.vue`
- `apps/web/app/features/garnishes/components/GarnishListScreen.vue`
- `apps/web/app/features/history/components/HistoryScreen.vue`
- `apps/web/app/features/internal-audit/components/InternalAuditScreen.vue`
- `apps/web/app/features/internal-auth/components/InternalAccountMenu.vue`
- `apps/web/app/features/internal-auth/components/InternalAuthScreen.vue`
- `apps/web/app/features/internal-catalog/components/InternalCatalogCategoriesScreen.vue`
- `apps/web/app/features/internal-catalog/components/InternalCatalogManagementScreen.vue`
- `apps/web/app/features/internal-catalog/components/InternalCatalogScreen.vue`
- `apps/web/app/features/internal-service-access/components/InternalServiceAccessScreen.vue`
- `apps/web/app/features/internal-service-access/components/InternalServiceProductsScreen.vue`
- `apps/web/app/features/internal-support/components/InternalSupportScreen.vue`
- `apps/web/app/features/invitations/components/InvitationAcceptanceScreen.vue`
- `apps/web/app/features/organizations/components/CompanyClosureBanner.vue`
- `apps/web/app/features/organizations/components/CompanyVenueInvitationScreen.vue`
- `apps/web/app/features/organizations/components/EmptyCompanyPageScreen.vue`
- `apps/web/app/features/organizations/components/OpenVenueDialog.vue`
- `apps/web/app/features/organizations/components/OrganizationLifecyclePanel.vue`
- `apps/web/app/features/organizations/components/VenueTimeZoneDialog.vue`
- `apps/web/app/features/preparations/components/PreparationCardDrawer.vue`
- `apps/web/app/features/preparations/components/PreparationFormDrawer.vue`
- `apps/web/app/features/preparations/components/PreparationListScreen.vue`
- `apps/web/app/features/products/components/IngredientSelector.vue`
- `apps/web/app/features/products/components/LocalIngredientListScreen.vue`
- `apps/web/app/features/products/components/ProductSearchResultDrawer.vue`
- `apps/web/app/features/products/components/WorkspaceProductSearchResults.vue`
- `apps/web/app/features/pwa/components/PwaUpdatePrompt.vue`
- `apps/web/app/features/registration/components/RegistrationForm.vue`
- `apps/web/app/features/schedule/components/ScheduleScreen.vue`
- `apps/web/app/features/support/components/PublicSupportDialog.vue`
- `apps/web/app/features/support/components/SupportLegacyRedirect.vue`
- `apps/web/app/features/support/components/SupportPageScreen.vue`
- `apps/web/app/features/support/components/SupportScreen.vue`
- `apps/web/app/features/team/components/TeamInvitationPanel.vue`
- `apps/web/app/features/team/components/TeamManagementContent.vue`
- `apps/web/app/features/team/components/TeamManagementPageScreen.vue`
- `apps/web/app/features/team/components/TeamMemberEditorDrawer.vue`
- `apps/web/app/features/team/components/TeamPageScreen.vue`
- `apps/web/app/features/team/components/TeamTerminationPanel.vue`
- `apps/web/app/features/workspace/components/MyVenueReminders.vue`
- `apps/web/app/features/workspace/components/RecentAuditEvents.vue`
- `apps/web/app/features/workspace/components/TodayShiftRoster.vue`
- `apps/web/app/features/workspace/components/TodayShiftRoster.vue`
- `apps/web/app/features/workspace/components/VenueHomeScreen.vue`
- `apps/web/app/pages/app/companies/[companyId]/venues/[venueId]/exports/[exportId].vue`
- `apps/web/app/pages/app/companies/[companyId]/venues/[venueId]/exports/index.vue`
- `apps/web/app/pages/app/companies/[companyId]/venues/[venueId]/history/index.vue`

### Файлы без изменений

- `apps/web/app/features/archive/components/ArchiveActionButton.vue`
- `apps/web/app/features/archive/components/ArchiveRestoreDialog.vue`
- `apps/web/app/features/cocktails/components/CocktailCategorySelect.vue`
- `apps/web/app/features/cocktails/components/CocktailGarnishSelect.vue`
- `apps/web/app/features/cocktails/components/CocktailReferenceSelect.vue`
- `apps/web/app/features/exports/components/ClosureExportPicker.vue`
- `apps/web/app/features/exports/components/ProductExportProgressDialog.vue`
- `apps/web/app/features/identity/components/AccountDeletionPendingPanel.vue`
- `apps/web/app/features/identity/components/AccountProfileDrawer.vue`
- `apps/web/app/features/identity/components/AccountProfilePanel.vue`
- `apps/web/app/features/organizations/components/CompanyExitDialog.vue`
- `apps/web/app/features/preparations/components/PreparationCategorySelect.vue`
- `apps/web/app/features/products/components/LocalIngredientCreateForm.vue`
- `apps/web/app/features/products/components/ProductCostCalculator.vue`
- `apps/web/app/features/workspace/components/TeamAnnouncementDialog.vue`
- `apps/web/app/features/workspace/components/TeamAnnouncements.vue`
- `apps/web/app/features/workspace/components/VenueChecklistEditorDialog.vue`
- `apps/web/app/features/workspace/components/VenueChecklists.vue`
- `apps/web/app/features/workspace/components/VenueWorkTasks.vue`

## Завершённая сверка чипов

Проверены 32 файлов с `Tag` и `Chip` по `TeamMembersTable.vue` и `primevue-tag.ts`. Компонент `Chip` в приложении не найден. Повторяющиеся локальные настройки заменены общими, роли приведены к нейтральному цвету. Цвета статусов и информационных меток сохранены. Для текстовых меток и дат используется тот же компактный размер. Визуальная проверка не выполнялась.

### Файлы с исправлениями

- `apps/web/app/components/entrypoints/PublicCocktailsDemo.vue`
- `apps/web/app/components/entrypoints/PublicEntryScreen.vue`
- `apps/web/app/components/entrypoints/PublicHomeDemo.vue`
- `apps/web/app/components/entrypoints/PublicScheduleDemo.vue`
- `apps/web/app/features/archive/components/ArchiveActionButton.vue`
- `apps/web/app/features/archive/components/ArchiveListScreen.vue`
- `apps/web/app/features/archive/components/ArchiveProductDrawer.vue`
- `apps/web/app/features/archive/components/ArchiveRestoreDialog.vue`
- `apps/web/app/features/archive/components/PermanentDeleteActionButton.vue`
- `apps/web/app/features/cocktails/components/CocktailCardDrawer.vue`
- `apps/web/app/features/cocktails/components/CocktailListScreen.vue`
- `apps/web/app/features/exports/components/ProductExportsScreen.vue`
- `apps/web/app/features/garnishes/components/GarnishCardDrawer.vue`
- `apps/web/app/features/garnishes/components/GarnishListScreen.vue`
- `apps/web/app/features/internal-catalog/components/InternalCatalogCategoriesScreen.vue`
- `apps/web/app/features/internal-catalog/components/InternalCatalogManagementScreen.vue`
- `apps/web/app/features/internal-service-access/components/InternalServiceAccessScreen.vue`
- `apps/web/app/features/internal-support/components/InternalSupportScreen.vue`
- `apps/web/app/features/preparations/components/PreparationCardDrawer.vue`
- `apps/web/app/features/preparations/components/PreparationListScreen.vue`
- `apps/web/app/features/products/components/HomeProductSearch.vue`
- `apps/web/app/features/products/components/ProductCostCalculator.vue`
- `apps/web/app/features/products/components/WorkspaceProductSearchResults.vue`
- `apps/web/app/features/schedule/components/ScheduleScreen.vue`
- `apps/web/app/features/support/components/SupportScreen.vue`
- `apps/web/app/features/team/components/InvitationList.vue`
- `apps/web/app/features/team/components/TeamMemberList.vue`
- `apps/web/app/features/team/components/TeamMembersTable.vue`
- `apps/web/app/features/workspace/components/TeamAnnouncements.vue`
- `apps/web/app/features/workspace/components/TodayShiftRoster.vue`

### Файлы без изменений

- `apps/web/app/features/identity/components/AccountProfilePanel.vue`
- `apps/web/app/features/team/components/TeamTerminationPanel.vue`

## Сверка полей, диалогов и панелей

Проверены структура `FloatLabel`, подписи, размеры контролов, ширина и кнопки закрытия `Dialog` и `Drawer` в 74 файлах. Образцы — `InviteEmployeeForm.vue`, `VenueChecklistEditorDialog.vue`, `TeamMemberEditorDrawer.vue` и `ScheduleScreen.vue`. Поля внутри `FloatLabel` приведены к малому размеру и подписи `text-xs`. Исправлены связь подписи категории, размеры отдельных диалогов и панели задачи, кнопки закрытия и перетаскивание диалогов.

Сохранены особенности мобильных диалогов входа, левой панели документации, прокрутки графика и динамического размера архивных диалогов. Поиск, фильтры, редактирование ячеек и встроенные действия сохраняют собственную компоновку. Отдельной предметной сверки требуют поля без `FloatLabel` в формах служебного доступа и компактных встроенных редакторах, а также специализированные контролы вне перечисленных типов. Визуальная проверка не выполнялась.

### Файлы с исправлениями

- `apps/web/app/features/documentation/components/DocumentationScreen.vue`
- `apps/web/app/features/identity/components/AccountDeletionPendingPanel.vue`
- `apps/web/app/features/identity/components/AccountProfileDrawer.vue`
- `apps/web/app/features/internal-catalog/components/InternalCatalogManagementScreen.vue`
- `apps/web/app/features/internal-catalog/components/InternalCatalogScreen.vue`
- `apps/web/app/features/internal-service-access/components/InternalServiceProductsScreen.vue`
- `apps/web/app/features/organizations/components/OrganizationLifecyclePanel.vue`
- `apps/web/app/features/organizations/components/VenueTimeZoneDialog.vue`
- `apps/web/app/features/schedule/components/ScheduleScreen.vue`
- `apps/web/app/features/team/components/TeamTerminationPanel.vue`
- `apps/web/app/features/workspace/components/VenueWorkTasks.vue`

### Остальные файлы структурной сверки

- `apps/web/app/components/TimePicker.vue`
- `apps/web/app/components/entrypoints/PublicCocktailsDemo.vue`
- `apps/web/app/components/entrypoints/PublicEntryScreen.vue`
- `apps/web/app/components/entrypoints/PublicHomeDemo.vue`
- `apps/web/app/features/archive/components/ArchiveActionButton.vue`
- `apps/web/app/features/archive/components/ArchiveListScreen.vue`
- `apps/web/app/features/archive/components/ArchiveProductDrawer.vue`
- `apps/web/app/features/archive/components/ArchiveRestoreDialog.vue`
- `apps/web/app/features/archive/components/PermanentDeleteActionButton.vue`
- `apps/web/app/features/cocktails/components/CocktailCardDrawer.vue`
- `apps/web/app/features/cocktails/components/CocktailCategorySelect.vue`
- `apps/web/app/features/cocktails/components/CocktailComponentRows.vue`
- `apps/web/app/features/cocktails/components/CocktailFormDrawer.vue`
- `apps/web/app/features/cocktails/components/CocktailGarnishSelect.vue`
- `apps/web/app/features/cocktails/components/CocktailListScreen.vue`
- `apps/web/app/features/cocktails/components/CocktailReferenceSelect.vue`
- `apps/web/app/features/exports/components/ProductExportProgressDialog.vue`
- `apps/web/app/features/exports/components/ProductExportsScreen.vue`
- `apps/web/app/features/garnishes/components/GarnishCardDrawer.vue`
- `apps/web/app/features/garnishes/components/GarnishComponentRows.vue`
- `apps/web/app/features/garnishes/components/GarnishFormDrawer.vue`
- `apps/web/app/features/garnishes/components/GarnishImpactDialog.vue`
- `apps/web/app/features/garnishes/components/GarnishListScreen.vue`
- `apps/web/app/features/history/components/HistoryScreen.vue`
- `apps/web/app/features/identity/components/LoginForm.vue`
- `apps/web/app/features/identity/components/PasswordRecoveryForm.vue`
- `apps/web/app/features/internal-auth/components/InternalAccountMenu.vue`
- `apps/web/app/features/internal-auth/components/InternalAuthScreen.vue`
- `apps/web/app/features/internal-catalog/components/InternalCatalogCategoriesScreen.vue`
- `apps/web/app/features/internal-service-access/components/InternalServiceAccessScreen.vue`
- `apps/web/app/features/internal-support/components/InternalSupportScreen.vue`
- `apps/web/app/features/invitations/components/InvitationAcceptanceScreen.vue`
- `apps/web/app/features/organizations/components/CompanyCreationForm.vue`
- `apps/web/app/features/organizations/components/CompanyExitDialog.vue`
- `apps/web/app/features/organizations/components/CompanyVenueInvitationForm.vue`
- `apps/web/app/features/organizations/components/OpenVenueDialog.vue`
- `apps/web/app/features/preparations/components/PreparationCardDrawer.vue`
- `apps/web/app/features/preparations/components/PreparationCategorySelect.vue`
- `apps/web/app/features/preparations/components/PreparationComponentRows.vue`
- `apps/web/app/features/preparations/components/PreparationFormDrawer.vue`
- `apps/web/app/features/preparations/components/PreparationImpactDialog.vue`
- `apps/web/app/features/preparations/components/PreparationListScreen.vue`
- `apps/web/app/features/products/components/HomeProductSearch.vue`
- `apps/web/app/features/products/components/IngredientSelector.vue`
- `apps/web/app/features/products/components/LocalIngredientCreateForm.vue`
- `apps/web/app/features/products/components/LocalIngredientListScreen.vue`
- `apps/web/app/features/products/components/ProductCostCalculator.vue`
- `apps/web/app/features/products/components/WorkspaceProductSearch.vue`
- `apps/web/app/features/products/components/WorkspaceProductSearchFields.vue`
- `apps/web/app/features/registration/components/EmailConfirmationForm.vue`
- `apps/web/app/features/registration/components/RegistrationForm.vue`
- `apps/web/app/features/support/components/PublicSupportDialog.vue`
- `apps/web/app/features/support/components/SupportScreen.vue`
- `apps/web/app/features/team/components/InviteEmployeeForm.vue`
- `apps/web/app/features/team/components/TeamManagementContent.vue`
- `apps/web/app/features/team/components/TeamMemberEditorDrawer.vue`
- `apps/web/app/features/workspace/components/MyVenueReminders.vue`
- `apps/web/app/features/workspace/components/TeamAnnouncementDialog.vue`
- `apps/web/app/features/workspace/components/TeamAnnouncements.vue`
- `apps/web/app/features/workspace/components/VenueChecklistEditorDialog.vue`
- `apps/web/app/features/workspace/components/VenueChecklistViewDialog.vue`
- `apps/web/app/features/workspace/components/VenueChecklists.vue`
- `apps/web/app/features/workspace/components/WorkspaceShell.vue`

## Перенос сообщений и чипов на общие компоненты

Образцы — `VenueChecklistEditorDialog.vue`, `TeamMemberEditorDrawer.vue`, `TeamMembersTable.vue`. Общие параметры берутся из `primevue-message.ts` и `primevue-tag.ts`. При переносе сохранены уровни важности, содержимое, условия показа и внешние классы. Сверка выполнена по коду, визуальная проверка не проводилась.

### Исключения сообщений

- `apps/web/app/features/workspace/components/VenueWorkTasks.vue` — поле причины внутри предупреждения требует полной ширины и вертикального интервала.
- `apps/web/app/features/support/components/SupportScreen.vue` — действие отзыва доступа внутри сообщения.
- `apps/web/app/features/schedule/components/ScheduleScreen.vue` — перенос длинного текста и ограничение ширины панели.

Обёртки исключены из соответствующих правил ESLint. Для остальных файлов прямые Message и Tag блокируются.

### Файлы с общими компонентами

- `apps/web/app/components/NetworkStatusBanner.vue`
- `apps/web/app/components/entrypoints/PublicCocktailsDemo.vue`
- `apps/web/app/components/entrypoints/PublicEntryPanelContent.vue`
- `apps/web/app/components/entrypoints/PublicEntryScreen.vue`
- `apps/web/app/components/entrypoints/PublicHomeDemo.vue`
- `apps/web/app/components/entrypoints/PublicScheduleDemo.vue`
- `apps/web/app/features/analytics/components/InternalProductAnalyticsScreen.vue`
- `apps/web/app/features/archive/components/ArchiveActionButton.vue`
- `apps/web/app/features/archive/components/ArchiveListScreen.vue`
- `apps/web/app/features/archive/components/ArchiveProductDrawer.vue`
- `apps/web/app/features/archive/components/ArchiveRestoreDialog.vue`
- `apps/web/app/features/archive/components/PermanentDeleteActionButton.vue`
- `apps/web/app/features/cocktails/components/CocktailCardDrawer.vue`
- `apps/web/app/features/cocktails/components/CocktailCategorySelect.vue`
- `apps/web/app/features/cocktails/components/CocktailFormDrawer.vue`
- `apps/web/app/features/cocktails/components/CocktailGarnishSelect.vue`
- `apps/web/app/features/cocktails/components/CocktailListScreen.vue`
- `apps/web/app/features/cocktails/components/CocktailReferenceSelect.vue`
- `apps/web/app/features/exports/components/ClosureExportPicker.vue`
- `apps/web/app/features/exports/components/ClosureOperationScreen.vue`
- `apps/web/app/features/exports/components/ExportActionButton.vue`
- `apps/web/app/features/exports/components/ProductExportProgressDialog.vue`
- `apps/web/app/features/exports/components/ProductExportsScreen.vue`
- `apps/web/app/features/garnishes/components/GarnishCardDrawer.vue`
- `apps/web/app/features/garnishes/components/GarnishFormDrawer.vue`
- `apps/web/app/features/garnishes/components/GarnishListScreen.vue`
- `apps/web/app/features/history/components/HistoryScreen.vue`
- `apps/web/app/features/identity/components/AccountDeletionPendingPanel.vue`
- `apps/web/app/features/identity/components/AccountProfileDrawer.vue`
- `apps/web/app/features/identity/components/AccountProfilePanel.vue`
- `apps/web/app/features/internal-audit/components/InternalAuditScreen.vue`
- `apps/web/app/features/internal-auth/components/InternalAccountMenu.vue`
- `apps/web/app/features/internal-auth/components/InternalAuthScreen.vue`
- `apps/web/app/features/internal-catalog/components/InternalCatalogCategoriesScreen.vue`
- `apps/web/app/features/internal-catalog/components/InternalCatalogManagementScreen.vue`
- `apps/web/app/features/internal-catalog/components/InternalCatalogScreen.vue`
- `apps/web/app/features/internal-service-access/components/InternalServiceAccessScreen.vue`
- `apps/web/app/features/internal-service-access/components/InternalServiceProductsScreen.vue`
- `apps/web/app/features/internal-support/components/InternalSupportScreen.vue`
- `apps/web/app/features/invitations/components/InvitationAcceptanceScreen.vue`
- `apps/web/app/features/organizations/components/CompanyClosureBanner.vue`
- `apps/web/app/features/organizations/components/CompanyExitDialog.vue`
- `apps/web/app/features/organizations/components/CompanyVenueInvitationScreen.vue`
- `apps/web/app/features/organizations/components/EmptyCompanyPageScreen.vue`
- `apps/web/app/features/organizations/components/OpenVenueDialog.vue`
- `apps/web/app/features/organizations/components/OrganizationLifecyclePanel.vue`
- `apps/web/app/features/organizations/components/VenueTimeZoneDialog.vue`
- `apps/web/app/features/preparations/components/PreparationCardDrawer.vue`
- `apps/web/app/features/preparations/components/PreparationCategorySelect.vue`
- `apps/web/app/features/preparations/components/PreparationFormDrawer.vue`
- `apps/web/app/features/preparations/components/PreparationListScreen.vue`
- `apps/web/app/features/products/components/HomeProductSearch.vue`
- `apps/web/app/features/products/components/IngredientSelector.vue`
- `apps/web/app/features/products/components/LocalIngredientCreateForm.vue`
- `apps/web/app/features/products/components/LocalIngredientListScreen.vue`
- `apps/web/app/features/products/components/ProductCostCalculator.vue`
- `apps/web/app/features/products/components/ProductSearchResultDrawer.vue`
- `apps/web/app/features/products/components/WorkspaceProductSearchResults.vue`
- `apps/web/app/features/pwa/components/PwaUpdatePrompt.vue`
- `apps/web/app/features/registration/components/RegistrationForm.vue`
- `apps/web/app/features/schedule/components/ScheduleScreen.vue`
- `apps/web/app/features/support/components/PublicSupportDialog.vue`
- `apps/web/app/features/support/components/SupportLegacyRedirect.vue`
- `apps/web/app/features/support/components/SupportPageScreen.vue`
- `apps/web/app/features/support/components/SupportScreen.vue`
- `apps/web/app/features/team/components/InvitationList.vue`
- `apps/web/app/features/team/components/TeamInvitationPanel.vue`
- `apps/web/app/features/team/components/TeamManagementContent.vue`
- `apps/web/app/features/team/components/TeamManagementPageScreen.vue`
- `apps/web/app/features/team/components/TeamMemberEditorDrawer.vue`
- `apps/web/app/features/team/components/TeamMemberList.vue`
- `apps/web/app/features/team/components/TeamMembersTable.vue`
- `apps/web/app/features/team/components/TeamPageScreen.vue`
- `apps/web/app/features/team/components/TeamTerminationPanel.vue`
- `apps/web/app/features/workspace/components/MyVenueReminders.vue`
- `apps/web/app/features/workspace/components/RecentAuditEvents.vue`
- `apps/web/app/features/workspace/components/TeamAnnouncementDialog.vue`
- `apps/web/app/features/workspace/components/TeamAnnouncements.vue`
- `apps/web/app/features/workspace/components/TodayShiftRoster.vue`
- `apps/web/app/features/workspace/components/VenueChecklistEditorDialog.vue`
- `apps/web/app/features/workspace/components/VenueChecklists.vue`
- `apps/web/app/features/workspace/components/VenueHomeScreen.vue`
- `apps/web/app/features/workspace/components/VenueWorkTasks.vue`
- `apps/web/app/pages/app/companies/[companyId]/venues/[venueId]/exports/[exportId].vue`
- `apps/web/app/pages/app/companies/[companyId]/venues/[venueId]/exports/index.vue`
- `apps/web/app/pages/app/companies/[companyId]/venues/[venueId]/history/index.vue`

## Календарные поля и подписи

По образцу TeamTerminationPanel.vue создан AppDatePicker.vue. Сохранены модель Date или null, ограничения дат, отключение и очистка по сценарию. На него переведены ScheduleScreen.vue, TeamAnnouncementDialog.vue, VenueWorkTasks.vue и TeamTerminationPanel.vue в своих каталогах. Подписи остаются связанными с полями через FloatLabel. В группах задачи и увольнения добавлен внешний отступ для подписи. Чек-лист сверён с VenueChecklistEditorDialog.vue, где уже используются FloatLabel, малый размер и внешний отступ.

HistoryScreen.vue сохраняет диапазон Date или null в массиве и панель кнопок. Это исключение из обёртки одиночной даты. TimePicker.vue сохраняет часы, шаг пять минут, очистку и подпись «Введите время».

ESLint блокирует прямой DatePicker вне двух обёрток и экрана истории. Проверка FloatLabel включена для задачи, чек-листа, объявления и панели увольнения. Проверяются вариант подписи, её связь и размер поля в однозначных случаях. Для остальных форм правило подключается по мере сверки. Визуальная проверка не выполнялась.

## Диалоги, панели и автоматические проверки

По образцам VenueChecklistEditorDialog.vue и TeamMemberEditorDrawer.vue созданы AppDialog.vue и AppDrawer.vue. Сохранены управление видимостью, события, содержимое и именованные слоты, ограничения закрытия и сценарные параметры. Размеры используют классы общей шкалы. Крестик квадратный, пользовательские параметры оформления сохраняются вместе с настройкой кнопки закрытия. Диалоги не перетаскиваются. Сверка выполнена по коду, визуальная проверка не проводилась.

### Исключения динамических размеров

- apps/web/app/features/organizations/components/OrganizationLifecyclePanel.vue — размер зависит от операции.
- apps/web/app/features/archive/components/ArchiveActionButton.vue — размер зависит от длины названия.
- apps/web/app/features/archive/components/PermanentDeleteActionButton.vue — размер зависит от операции удаления.
- apps/web/app/features/archive/components/ArchiveRestoreDialog.vue — размер зависит от количества и длины названий.

Правила ESLint проверяют использование обёрток, размер, запрет перетаскивания и однозначные свойства подписей. Действующий CI уже запускает pnpm lint, который включает веб-приложение. Изменять условия публикации не потребовалось.

### Файлы с диалогами и панелями

- apps/web/app/components/entrypoints/PublicEntryScreen.vue
- apps/web/app/features/archive/components/ArchiveActionButton.vue
- apps/web/app/features/archive/components/ArchiveProductDrawer.vue
- apps/web/app/features/archive/components/ArchiveRestoreDialog.vue
- apps/web/app/features/archive/components/PermanentDeleteActionButton.vue
- apps/web/app/features/cocktails/components/CocktailCardDrawer.vue
- apps/web/app/features/cocktails/components/CocktailFormDrawer.vue
- apps/web/app/features/documentation/components/DocumentationScreen.vue
- apps/web/app/features/exports/components/ProductExportProgressDialog.vue
- apps/web/app/features/garnishes/components/GarnishCardDrawer.vue
- apps/web/app/features/garnishes/components/GarnishFormDrawer.vue
- apps/web/app/features/garnishes/components/GarnishImpactDialog.vue
- apps/web/app/features/identity/components/AccountProfileDrawer.vue
- apps/web/app/features/internal-auth/components/InternalAccountMenu.vue
- apps/web/app/features/internal-service-access/components/InternalServiceProductsScreen.vue
- apps/web/app/features/internal-support/components/InternalSupportScreen.vue
- apps/web/app/features/organizations/components/CompanyExitDialog.vue
- apps/web/app/features/organizations/components/OpenVenueDialog.vue
- apps/web/app/features/organizations/components/OrganizationLifecyclePanel.vue
- apps/web/app/features/organizations/components/VenueTimeZoneDialog.vue
- apps/web/app/features/preparations/components/PreparationCardDrawer.vue
- apps/web/app/features/preparations/components/PreparationFormDrawer.vue
- apps/web/app/features/preparations/components/PreparationImpactDialog.vue
- apps/web/app/features/products/components/LocalIngredientListScreen.vue
- apps/web/app/features/products/components/WorkspaceProductSearch.vue
- apps/web/app/features/schedule/components/ScheduleScreen.vue
- apps/web/app/features/support/components/PublicSupportDialog.vue
- apps/web/app/features/team/components/TeamMemberEditorDrawer.vue
- apps/web/app/features/team/components/TeamTerminationPanel.vue
- apps/web/app/features/workspace/components/TeamAnnouncementDialog.vue
- apps/web/app/features/workspace/components/TeamAnnouncements.vue
- apps/web/app/features/workspace/components/VenueChecklistEditorDialog.vue
- apps/web/app/features/workspace/components/VenueChecklistViewDialog.vue
- apps/web/app/features/workspace/components/VenueChecklists.vue
- apps/web/app/features/workspace/components/VenueWorkTasks.vue
- apps/web/app/features/workspace/components/WorkspaceShell.vue

## Итоговые статические проверки

Корневой pnpm lint и сборка веб-приложения прошли. Локальный каталог .demo/runtime содержит собранный код и исключён из ESLint вместе с остальными результатами сборки. CI в .github/workflows/ci.yml запускает корневой lint. Сборка сообщает о размере чанков и устаревшем параметре css.devSourcemap. Тесты, проверка типов и браузерная проверка не выполнялись.

## Подробные карты продукции

Редактирование и просмотр используют стандартный `drawer-size-lg` в
`PreparationFormDrawer.vue`, `GarnishFormDrawer.vue`, `CocktailFormDrawer.vue` и
соответствующих `*CardDrawer.vue`. На телефоне панель занимает всю ширину.

Сверены `PreparationFormDrawer.vue`, `PreparationComponentRows.vue` и
`PreparationCardDrawer.vue`. В редакторе применены штатные поля
с плавающими подписями, размеры small, токены границ и общие сообщения и метки.
Визуальная проверка не выполнялась.
Обёртка `apps/web/app/components/AppTextarea.vue` повторяет оформление поля технологии
в обычной карточке и запрещает ручное изменение размера. Вложенные поля и кнопки используют
стандартные размеры и токены границ. Отклонений по ширине панели нет.

Редактор повторяет строки состава и выхода из `PreparationCardDrawer.vue`,
`GarnishCardDrawer.vue` и `CocktailCardDrawer.vue` без заголовков и маркеров секций по запросу
пользователя. Для закрепления действий используется нижняя панель `AppDrawer`, как в обычных
формах. Крестики используют `AppCrossButton`, подсказка — `AppMessage` с уровнем info.
Сверены классы строк, разделители, отступы и состояния по исходникам. Визуальная проверка
не проводилась.
