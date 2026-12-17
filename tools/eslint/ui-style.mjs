function normalizedName(name) {
  return name.replaceAll("-", "").toLowerCase();
}

function attribute(node, name) {
  return node.startTag.attributes.find(
    (item) =>
      (!item.directive && normalizedName(item.key.name) === normalizedName(name)) ||
      (item.directive &&
        item.key.name.name === "bind" &&
        item.key.argument?.name &&
        normalizedName(item.key.argument.name) === normalizedName(name)),
  );
}

// Исключения разрешены только для явно отмеченных сообщений.
export const messageExceptions = {
  "apps/web/app/features/workspace/components/VenueWorkTasks.vue":
    "Поле причины внутри предупреждения",
  "apps/web/app/features/support/components/SupportScreen.vue":
    "Действие отзыва доступа внутри сообщения",
  "apps/web/app/features/schedule/components/ScheduleScreen.vue":
    "Перенос длинного текста в ограниченной панели",
};

export const datePickerExceptions = {
  "apps/web/app/components/TimePicker.vue": "Выбор времени с шагом пять минут",
  "apps/web/app/components/AppDatePicker.vue": "Реализация календарного поля",
  "apps/web/app/features/history/components/HistoryScreen.vue":
    "Диапазон дат с панелью кнопок и массивом значений",
};

export const dynamicDialogSizes = {
  "apps/web/app/features/organizations/components/OrganizationLifecyclePanel.vue":
    "Размер зависит от типа операции",
  "apps/web/app/features/archive/components/ArchiveActionButton.vue": "Размер зависит от названия",
  "apps/web/app/features/archive/components/PermanentDeleteActionButton.vue":
    "Размер зависит от операции удаления",
  "apps/web/app/features/archive/components/ArchiveRestoreDialog.vue":
    "Размер зависит от количества и длины названий",
};

const dialogBehavior = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      size: "Укажите размер из стандартной шкалы через size или класс размера.",
      dynamic: "Проверьте динамический размер вручную и зафиксируйте исключение с причиной.",
      draggable: 'Диалог должен использовать :draggable="false".',
    },
  },
  create(context) {
    const services = context.sourceCode.parserServices;
    if (!services.defineTemplateBodyVisitor) return {};
    return services.defineTemplateBodyVisitor({
      VElement(node) {
        const name = normalizedName(node.rawName);
        const dialog = name === "appdialog" || name === "dialog";
        const directDialog = name === "dialog";
        if (!dialog && name !== "appdrawer" && name !== "drawer") return;
        const size = attribute(node, "size");
        const classes = attribute(node, "class");
        const prefix = dialog ? "dialog-size-" : "drawer-size-";
        if (size?.directive && size.value?.expression?.type !== "Literal")
          context.report({ node: size, messageId: "dynamic" });
        else if (
          size &&
          !["sm", "md", "lg", ...(!dialog ? ["xs"] : [])].includes(
            size.directive ? size.value?.expression?.value : size.value?.value,
          )
        )
          context.report({ node: size, messageId: "size" });
        if (!size && !staticAttribute(node, "class")?.includes(prefix)) {
          if (classes?.directive && dialog && isException(context.filename, dynamicDialogSizes)) {
            // Проверенный вычисляемый класс сохраняет размер сценария.
          } else {
            context.report({
              node: node.startTag,
              messageId: classes?.directive ? "dynamic" : "size",
            });
          }
        }
        const draggable = attribute(node, "draggable");
        if (
          dialog &&
          ((directDialog && !draggable) ||
            (draggable && (!draggable.directive || draggable.value?.expression?.value !== false)))
        )
          context.report({ node: draggable ?? node.startTag, messageId: "draggable" });
      },
    });
  },
};

function staticAttribute(node, name) {
  return node.startTag.attributes.find((item) => !item.directive && item.key.name === name)?.value
    ?.value;
}

function comparableAttribute(context, node, name) {
  const attr = attribute(node, name);
  if (!attr?.value) return undefined;
  if (!attr.directive) return `literal:${attr.value.value}`;
  const expression = attr.value.expression;
  if (!expression) return undefined;
  if (expression.type === "Literal") return `literal:${expression.value}`;
  return `expression:${context.sourceCode.getText(expression)}`;
}

const floatLabel = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      variant: 'Используйте FloatLabel с variant="on".',
      label: "Добавьте связанную подпись label с классом text-xs.",
      size: 'Укажите size="small" для поля внутри FloatLabel.',
    },
  },
  create(context) {
    const services = context.sourceCode.parserServices;
    if (!services.defineTemplateBodyVisitor) return {};
    return services.defineTemplateBodyVisitor({
      VElement(node) {
        if (node.rawName !== "FloatLabel") return;
        if (staticAttribute(node, "variant") !== "on")
          context.report({ node: node.startTag, messageId: "variant" });
        const elements = node.children.filter((child) => child.type === "VElement");
        const field = elements.find((child) =>
          ["InputText", "Textarea", "Select", "AppDatePicker", "DatePicker"].includes(
            child.rawName,
          ),
        );
        if (!field) return;
        const label = elements.find((child) => child.rawName === "label");
        const idName = ["Select", "AppDatePicker", "DatePicker"].includes(field.rawName)
          ? "input-id"
          : "id";
        const id =
          comparableAttribute(context, field, idName) ??
          (field.rawName === "InputText"
            ? comparableAttribute(context, field, "input-id")
            : undefined) ??
          (field.rawName === "Select" ? comparableAttribute(context, field, "id") : undefined);
        const labelFor = label && comparableAttribute(context, label, "for");
        if (
          !label ||
          !staticAttribute(label, "class")?.split(/\s+/).includes("text-xs") ||
          !id ||
          !labelFor ||
          id !== labelFor
        )
          context.report({ node: node.startTag, messageId: "label" });
        if (
          field.rawName !== "AppDatePicker" &&
          staticAttribute(field, "size") !== "small" &&
          comparableAttribute(context, field, "size") !== "literal:small"
        )
          context.report({ node: field.startTag, messageId: "size" });
      },
    });
  },
};

function isException(filename, exceptions) {
  const normalized = filename.replaceAll("\\", "/");
  return Object.keys(exceptions).some((path) => normalized.endsWith("/" + path));
}

function preferComponent(component, replacement, condition = () => true, exceptions = {}) {
  return {
    meta: {
      type: "suggestion",
      schema: [],
      messages: { prefer: "Используйте {{replacement}} для стандартного оформления." },
    },
    create(context) {
      const services = context.sourceCode.parserServices;
      if (!services.defineTemplateBodyVisitor) return {};
      return services.defineTemplateBodyVisitor({
        VElement(node) {
          if (
            normalizedName(node.rawName) === normalizedName(component) &&
            condition(node) &&
            !(
              isException(context.filename, exceptions) &&
              (exceptions === datePickerExceptions ||
                staticAttribute(node, "data-ui-style-exception") === "message")
            )
          )
            context.report({ node: node.startTag, messageId: "prefer", data: { replacement } });
        },
      });
    },
  };
}

function isTimePicker(node) {
  const timeOnly = attribute(node, "time-only");
  if (!timeOnly) return false;
  if (!timeOnly.directive) return true;
  // Динамическое значение требует явного выбора обёртки.
  return timeOnly.value?.expression?.value !== false;
}

export default {
  rules: {
    "prefer-message": preferComponent("Message", "AppMessage", undefined, messageExceptions),
    "prefer-tag": preferComponent("Tag", "AppTag"),
    "prefer-dialog": preferComponent("Dialog", "AppDialog"),
    "prefer-drawer": preferComponent("Drawer", "AppDrawer"),
    "dialog-behavior": dialogBehavior,
    "prefer-time-picker": preferComponent("DatePicker", "TimePicker", isTimePicker),
    "prefer-date-picker": preferComponent(
      "DatePicker",
      "AppDatePicker",
      (node) => !isTimePicker(node),
      datePickerExceptions,
    ),
    "float-label": floatLabel,
  },
};
