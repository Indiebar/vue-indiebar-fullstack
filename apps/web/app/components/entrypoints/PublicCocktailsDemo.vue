<template>
  <div
    class="cocktails-demo relative isolate h-[37rem] min-w-0 overflow-hidden rounded-lg border border-[var(--p-content-border-color)] bg-[var(--p-content-background)] text-color shadow-sm"
    aria-label="Пример каталога коктейлей с открытой формой создания"
  >
    <div class="absolute inset-0 min-w-0 p-3" aria-hidden="true" inert>
      <header class="flex items-center justify-between gap-2">
        <h3 class="text-base font-semibold">Коктейли</h3>
        <Button
          as="span"
          label="Создать коктейль"
          size="small"
          tabindex="-1"
          aria-hidden="true"
          class="pointer-events-none"
        />
      </header>
      <div class="mt-3 pt-2">
        <FloatLabel variant="on">
          <IconField>
            <InputIcon class="pi pi-search" />
            <InputText
              id="cocktails-demo-search"
              readonly
              tabindex="-1"
              class="pointer-events-none w-full"
              size="small"
            />
          </IconField>
          <label for="cocktails-demo-search" class="text-xs">Поиск по названию</label>
        </FloatLabel>
      </div>
      <div class="mt-3 min-w-0 overflow-hidden">
        <DataTable
          :value="cocktails"
          data-key="name"
          size="small"
          class="catalog-list-table w-full text-sm"
          :pt="cocktailTablePt"
        >
          <Column field="name" header="Название">
            <template #body="{ data }">
              <span class="font-medium">{{ data.name }}</span>
            </template>
          </Column>
          <Column field="category" header="Категория" />
          <Column field="status" header="Статус">
            <template #body="{ data }">
              <Tag :value="data.status" severity="success" :pt="compactTagPt" />
            </template>
          </Column>
        </DataTable>
      </div>
    </div>

    <div class="cocktails-demo-mask absolute inset-0 z-10" aria-hidden="true" />

    <aside
      class="cocktails-demo-drawer pointer-events-none absolute inset-y-0 right-0 z-20 flex flex-col"
      aria-hidden="true"
      inert
    >
      <header class="flex shrink-0 items-center justify-between gap-2 px-3 py-3">
        <h3 class="min-w-0 text-base font-semibold">Создать коктейль</h3>
        <Button
          as="span"
          icon="pi pi-times"
          severity="secondary"
          variant="text"
          size="small"
          tabindex="-1"
          aria-hidden="true"
          class="pointer-events-none"
        />
      </header>

      <div class="min-h-0 flex-1 overflow-hidden px-3 py-2">
        <div class="grid gap-2 sm:grid-cols-2">
          <div class="pt-2">
            <FloatLabel variant="on">
              <InputText
                id="cocktails-demo-name"
                readonly
                tabindex="-1"
                class="w-full"
                size="small"
              />
              <label for="cocktails-demo-name" class="text-xs">Название</label>
            </FloatLabel>
          </div>
          <div class="pt-2">
            <FloatLabel variant="on">
              <Select
                input-id="cocktails-demo-status"
                :model-value="'Проработка'"
                :options="['Активен', 'Проработка']"
                tabindex="-1"
                class="w-full"
                size="small"
              />
              <label for="cocktails-demo-status" class="text-xs">Статус</label>
            </FloatLabel>
          </div>
        </div>

        <div
          class="mt-3 rounded-lg border border-[var(--p-content-border-color)] p-3"
          :style="{ backgroundColor: 'var(--p-surface-100)' }"
        >
          <div class="grid gap-2 sm:grid-cols-2">
            <div class="pt-2">
              <FloatLabel variant="on">
                <InputText
                  id="cocktails-demo-ingredient"
                  readonly
                  tabindex="-1"
                  class="w-full"
                  size="small"
                />
                <label for="cocktails-demo-ingredient" class="text-xs">Ингредиент</label>
              </FloatLabel>
            </div>
            <div class="grid grid-cols-2 gap-2 pt-2">
              <FloatLabel variant="on">
                <InputText
                  id="cocktails-demo-amount"
                  readonly
                  tabindex="-1"
                  class="w-full"
                  size="small"
                />
                <label for="cocktails-demo-amount" class="text-xs">Кол-во</label>
              </FloatLabel>
              <FloatLabel variant="on">
                <Select
                  input-id="cocktails-demo-unit"
                  :model-value="'мл'"
                  :options="['мл', 'г', 'шт.']"
                  tabindex="-1"
                  class="w-full"
                  size="small"
                />
                <label for="cocktails-demo-unit" class="text-xs">Ед. изм.</label>
              </FloatLabel>
            </div>
          </div>
        </div>
        <Button
          as="span"
          label="Добавить ингредиент"
          size="small"
          tabindex="-1"
          aria-hidden="true"
          class="pointer-events-none mt-3 w-full"
        />

        <div class="mt-3 grid gap-2 sm:grid-cols-3">
          <div class="pt-2">
            <FloatLabel variant="on">
              <Select
                input-id="cocktails-demo-glass"
                :options="['Купе', 'Хайбол', 'Олд-фэшн']"
                tabindex="-1"
                class="w-full"
                size="small"
              />
              <label for="cocktails-demo-glass" class="text-xs">Посуда</label>
            </FloatLabel>
          </div>
          <div class="pt-2">
            <FloatLabel variant="on">
              <Select
                input-id="cocktails-demo-ice"
                :options="['Кубики', 'Дроблёный лёд']"
                tabindex="-1"
                class="w-full"
                size="small"
              />
              <label for="cocktails-demo-ice" class="text-xs">Лёд</label>
            </FloatLabel>
          </div>
          <div class="pt-2">
            <FloatLabel variant="on">
              <Select
                input-id="cocktails-demo-method"
                :options="['Шейк', 'Стир', 'Билд']"
                tabindex="-1"
                class="w-full"
                size="small"
              />
              <label for="cocktails-demo-method" class="text-xs">Метод</label>
            </FloatLabel>
          </div>
        </div>
        <div class="mt-3 pt-2">
          <FloatLabel variant="on">
            <Select
              input-id="cocktails-demo-garnish"
              :model-value="null"
              :options="['Гарнир']"
              tabindex="-1"
              class="w-full"
              size="small"
            />
            <label for="cocktails-demo-garnish" class="text-xs">Гарнир</label>
          </FloatLabel>
        </div>
        <div class="mt-3 hidden pt-2 sm:block">
          <FloatLabel variant="on">
            <Textarea
              id="cocktails-demo-technology"
              readonly
              tabindex="-1"
              rows="2"
              class="w-full resize-none"
              size="small"
            />
            <label for="cocktails-demo-technology" class="text-xs">Технология приготовления</label>
          </FloatLabel>
        </div>
        <div class="mt-3 hidden pt-2 sm:block">
          <FloatLabel variant="on">
            <MultiSelect
              input-id="cocktails-demo-category"
              :model-value="[]"
              :options="['Классические', 'Игристые', 'Тропические', 'Аперитивы']"
              tabindex="-1"
              class="w-full"
              size="small"
            />
            <label for="cocktails-demo-category" class="text-xs">Категория</label>
          </FloatLabel>
        </div>
        <div
          class="mt-3 hidden grid-cols-[minmax(0,1fr)_6rem] gap-4 pt-2 sm:grid sm:grid-cols-[1fr_10rem]"
        >
          <FloatLabel variant="on">
            <InputText
              id="cocktails-demo-output"
              readonly
              tabindex="-1"
              class="w-full"
              size="small"
            />
            <label for="cocktails-demo-output" class="text-xs">Фактический выход</label>
          </FloatLabel>
          <FloatLabel variant="on">
            <Select
              input-id="cocktails-demo-output-unit"
              :model-value="null"
              :options="['мл', 'г', 'шт.']"
              tabindex="-1"
              class="w-full"
              size="small"
            />
            <label for="cocktails-demo-output-unit" class="text-xs">Ед. изм.</label>
          </FloatLabel>
        </div>
      </div>

      <footer class="flex shrink-0 justify-end gap-2 px-3 py-2">
        <Button
          as="span"
          label="Отмена"
          severity="secondary"
          variant="text"
          size="small"
          tabindex="-1"
          aria-hidden="true"
          class="pointer-events-none"
        />
        <Button
          as="span"
          label="Сохранить"
          size="small"
          tabindex="-1"
          aria-hidden="true"
          class="pointer-events-none"
        />
      </footer>
    </aside>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: "PublicCocktailsDemo" });

const cocktails = [
  { name: "Margarita", category: "Классические", status: "Активен" },
  { name: "Mimosa", category: "Игристые", status: "Активен" },
  { name: "Pina Colada", category: "Тропические", status: "Активен" },
  { name: "Daiquiri", category: "Классические", status: "Активен" },
  { name: "Mojito", category: "Классические", status: "Активен" },
  { name: "Aperol Spritz", category: "Аперитивы", status: "Активен" },
  { name: "Espresso Martini", category: "Кофейные", status: "Активен" },
  { name: "Negroni", category: "Классические", status: "Активен" },
  { name: "Manhattan", category: "Классические", status: "Активен" },
  { name: "Spicy Margarita", category: "Авторские", status: "Активен" },
  { name: "Paloma", category: "Текила", status: "Активен" },
  { name: "Bloody Mary", category: "Бранч", status: "Активен" },
];

const cocktailTablePt = {
  root: {
    style: {
      "--p-datatable-border-color": "var(--p-content-border-color)",
      "--p-datatable-header-cell-background": "transparent",
      "--p-datatable-row-background": "transparent",
      border: "1px solid var(--p-datatable-border-color)",
      borderRadius: "var(--p-content-border-radius)",
    },
  },
  headerCell: {
    class: "whitespace-nowrap px-1 py-1 text-sm",
    style: {
      borderTop: "0",
      borderRight: "0",
      borderLeft: "0",
      borderBottom: "1px solid var(--p-content-border-color)",
      fontWeight: "400",
    },
  },
  bodyCell: {
    class: "px-1 py-1 text-sm",
    style: {
      borderTop: "0",
      borderRight: "0",
      borderLeft: "0",
      borderBottom: "1px solid var(--p-content-border-color)",
    },
  },
};

const compactTagPt = {
  root: { style: { fontSize: "0.75rem", padding: "0.125rem 0.375rem" } },
  label: { style: { fontWeight: "400" } },
};
</script>

<style scoped>
.cocktails-demo-mask {
  background: var(--p-mask-background);
}

.cocktails-demo-drawer {
  width: 72%;
  background: var(--p-content-background);
  box-shadow: var(--p-drawer-shadow);
}
</style>
