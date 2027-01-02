import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MoreVertical, Star } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { Item } from '../../types';
import { DynamicIcon } from '../common/DynamicIcon';

interface ItemCardProps {
  item: Item;
  accentColor?: string;
  showCategoryBadge?: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
  onMenuPress: () => void;
}

export function ItemCard({
  item,
  accentColor,
  showCategoryBadge = false,
  onPress,
  onToggleFavorite,
  onMenuPress,
}: ItemCardProps) {
  const { theme } = useTheme();
  const color = accentColor ?? item.categoryColor ?? theme.colors.primary;
  const fieldCount = item.fieldCount ?? 0;
  const childCount = item.childItemCount ?? 0;
  const metaParts: string[] = [];
  if (childCount > 0) {
    metaParts.push(`${childCount} ${childCount === 1 ? 'child' : 'children'}`);
  }
  if (fieldCount > 0 || childCount === 0) {
    metaParts.push(`${fieldCount} ${fieldCount === 1 ? 'field' : 'fields'}`);
  }
  const metaLabel = metaParts.join(' • ');

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onMenuPress}
      android_ripple={{ color: theme.colors.primarySoft }}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.lg,
          opacity: pressed ? 0.94 : 1,
        },
      ]}
    >
      <View style={[styles.iconBox, { backgroundColor: `${color}1C` }]}>
        <DynamicIcon name={item.icon} size={22} color={color} />
      </View>

      <View style={styles.body}>
        <Text
          style={[styles.name, { color: theme.colors.text }]}
          numberOfLines={1}
        >
          {item.name}
        </Text>
        {item.description ? (
          <Text
            style={[styles.desc, { color: theme.colors.textSecondary }]}
            numberOfLines={1}
          >
            {item.description}
          </Text>
        ) : null}
        <View style={styles.metaRow}>
          <Text style={[styles.meta, { color: theme.colors.textMuted }]}>
            {metaLabel}
          </Text>
          {showCategoryBadge && item.categoryName ? (
            <View
              style={[styles.catBadge, { backgroundColor: `${color}18` }]}
            >
              <Text style={[styles.catText, { color }]} numberOfLines={1}>
                {item.categoryName}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={onToggleFavorite}
          hitSlop={10}
          style={styles.actionBtn}
        >
          <Star
            size={18}
            color={item.isFavorite ? '#F59E0B' : theme.colors.textMuted}
            fill={item.isFavorite ? '#F59E0B' : 'transparent'}
          />
        </Pressable>
        <Pressable onPress={onMenuPress} hitSlop={10} style={styles.actionBtn}>
          <MoreVertical size={18} color={theme.colors.textMuted} />
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderWidth: 1,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  body: {
    flex: 1,
    marginRight: 8,
  },
  name: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  desc: {
    fontSize: 12.5,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
    gap: 8,
  },
  meta: {
    fontSize: 12,
    fontWeight: '600',
  },
  catBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    maxWidth: 140,
  },
  catText: {
    fontSize: 11,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionBtn: {
    padding: 6,
    borderRadius: 8,
  },
});
