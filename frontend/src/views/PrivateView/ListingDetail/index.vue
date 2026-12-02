<script setup lang="ts">
defineOptions({ name: 'ClientListingDetail' })

import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import axios from 'axios'

import { useToast } from 'primevue/usetoast'
import { useConfirm } from 'primevue/useconfirm'
import ConfirmDialog from 'primevue/confirmdialog'

import Avatar from 'primevue/avatar'
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import Divider from 'primevue/divider'

import { useListingStore } from '@/stores/listing'
import { useUserStore } from '@/stores/user'
import type ListingInterface from '@/domain/listing/types/ListingInterface'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const confirm = useConfirm()
const listingStore = useListingStore()
const userStore = useUserStore()

const listing = ref<ListingInterface | null>(null)
const loading = ref(true)
const notFound = ref(false)
const failed = ref(false)

// A mesma tela atende a área do aluno (/app) e a do admin (/admin).
const isAdminArea = computed(
  () =>
    route.matched.some((item) => item.meta.role === 'admin') ||
    String(route.name).startsWith('admin.'),
)
const listingId = computed(() => String(route.params.id ?? ''))
const isOwner = computed(() => !!listing.value && listing.value.sellerId === userStore.user?.id)

// ---- Rótulos e formatação ---------------------------------------------------

const STATUS_META: Record<string, { label: string; severity: 'success' | 'secondary' | 'warn' }> = {
  ACTIVE: { label: 'Ativo', severity: 'success' },
  SOLD: { label: 'Vendido', severity: 'secondary' },
  INACTIVE: { label: 'Inativo', severity: 'warn' },
}
const TYPE_LABEL: Record<string, string> = { SELL: 'Venda', DONATE: 'Doação' }
const CONDITION_LABEL: Record<string, string> = { NEW: 'Novo', USED: 'Usado' }

const statusMeta = computed(
  () =>
    STATUS_META[listing.value?.status ?? ''] ?? {
      label: listing.value?.status ?? '',
      severity: 'secondary' as const,
    },
)

const currencyFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const priceLabel = computed(() => {
  if (!listing.value) return ''
  if (listing.value.type === 'DONATE') return 'Doação'
  return currencyFormatter.format(Number(listing.value.price))
})

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' })
function formatDate(value: string): string {
  return dateFormatter.format(new Date(value))
}

// ---- Galeria ----------------------------------------------------------------

// A capa sempre vem primeiro; o restante segue a posição definida no upload.
const images = computed(() =>
  [...(listing.value?.images ?? [])].sort((a, b) => {
    if (a.isCover !== b.isCover) return a.isCover ? -1 : 1
    return (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER)
  }),
)

const activeIndex = ref(0)
const activeImage = computed(() => images.value[activeIndex.value])

function selectImage(index: number): void {
  activeIndex.value = index
}

function step(direction: 1 | -1): void {
  const total = images.value.length
  if (total < 2) return
  activeIndex.value = (activeIndex.value + direction + total) % total
}

function onGalleryKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowRight') step(1)
  else if (event.key === 'ArrowLeft') step(-1)
}

// ---- Carregamento -----------------------------------------------------------

async function load(): Promise<void> {
  loading.value = true
  notFound.value = false
  failed.value = false
  listing.value = null
  activeIndex.value = 0

  try {
    const { listing: found } = await listingStore.actFindOneListing(listingId.value)
    listing.value = found
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) notFound.value = true
    else failed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)
watch(listingId, load)

// ---- Ações ------------------------------------------------------------------

function goBack(): void {
  router.push({ name: isAdminArea.value ? 'admin.ads' : 'client.home' })
}

function editListing(): void {
  if (!listing.value) return
  router.push({
    name: isAdminArea.value ? 'admin.ads.edit' : 'client.ads.edit',
    params: { id: listing.value.id },
  })
}

// Admin pode remover qualquer anúncio (moderação); a API também aceita o dono.
const canDelete = computed(() => isAdminArea.value && !!listing.value)

function confirmDelete(): void {
  if (!listing.value) return
  const target = listing.value

  confirm.require({
    header: 'Excluir anúncio',
    message: `Tem certeza que deseja excluir "${target.title}"? Esta ação não pode ser desfeita.`,
    icon: 'pi pi-exclamation-triangle',
    rejectLabel: 'Cancelar',
    acceptLabel: 'Excluir',
    acceptProps: { severity: 'danger' },
    rejectProps: { severity: 'secondary', outlined: true },
    accept: () => deleteListing(target),
  })
}

async function deleteListing(target: ListingInterface): Promise<void> {
  try {
    await listingStore.actDeleteListing(target.id)
    toast.add({ severity: 'success', summary: 'Anúncio excluído', life: 3000 })
    goBack()
  } catch {
    toast.add({
      severity: 'error',
      summary: 'Erro ao excluir anúncio',
      detail: 'Não foi possível excluir o anúncio.',
      life: 3000,
    })
  }
}

function startChat(): void {
  if (!listing.value) return
  router.push({
    name: 'client.chat.conversation',
    params: { listingId: listing.value.id, contactId: listing.value.sellerId },
  })
}
</script>

<template>
  <section class="mx-auto w-full max-w-5xl space-y-4">
    <ConfirmDialog />

    <Button
      label="Voltar para anúncios"
      icon="pi pi-arrow-left"
      severity="secondary"
      text
      @click="goBack"
    />

    <div
      v-if="loading"
      class="flex items-center justify-center gap-2 rounded-2xl border border-slate-100 bg-white py-24 text-slate-500"
    >
      <i class="pi pi-spin pi-spinner text-2xl" />
      <span>Carregando anúncio...</span>
    </div>

    <div
      v-else-if="notFound || failed"
      class="flex flex-col items-center gap-3 rounded-2xl border border-slate-100 bg-white px-6 py-20 text-center"
    >
      <i class="pi pi-exclamation-circle text-4xl text-slate-300" />
      <p class="font-semibold text-slate-800">
        {{ notFound ? 'Anúncio não encontrado' : 'Não foi possível carregar o anúncio' }}
      </p>
      <p class="text-sm text-slate-500">
        {{
          notFound
            ? 'Ele pode ter sido removido pelo anunciante.'
            : 'Verifique sua conexão e tente novamente.'
        }}
      </p>
      <div class="mt-2 flex gap-2">
        <Button v-if="failed" label="Tentar novamente" icon="pi pi-refresh" @click="load" />
        <Button label="Ver outros anúncios" severity="secondary" outlined @click="goBack" />
      </div>
    </div>

    <article
      v-else-if="listing"
      class="grid! grid-cols-1! gap-6 rounded-2xl border border-slate-100 bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.02)] sm:p-6 lg:grid-cols-5!"
    >
      <!-- Galeria -->
      <div class="space-y-3 lg:col-span-3" @keydown="onGalleryKeydown">
        <div
          class="relative flex aspect-4/3 items-center justify-center overflow-hidden rounded-xl bg-slate-100"
        >
          <img
            v-if="activeImage"
            :src="activeImage.url"
            :alt="`${listing.title} — foto ${activeIndex + 1} de ${images.length}`"
            class="h-full w-full object-contain"
          />
          <i v-else class="pi pi-image text-6xl text-slate-300" aria-label="Anúncio sem fotos" />

          <Tag
            v-if="activeImage?.isCover"
            value="Capa"
            severity="contrast"
            class="absolute left-3 top-3"
          />

          <template v-if="images.length > 1">
            <Button
              icon="pi pi-chevron-left"
              rounded
              severity="secondary"
              aria-label="Foto anterior"
              class="absolute left-3 top-1/2 -translate-y-1/2"
              @click="step(-1)"
            />
            <Button
              icon="pi pi-chevron-right"
              rounded
              severity="secondary"
              aria-label="Próxima foto"
              class="absolute right-3 top-1/2 -translate-y-1/2"
              @click="step(1)"
            />
            <span
              class="absolute bottom-3 right-3 rounded-full bg-slate-900/70 px-2.5 py-1 text-xs font-medium text-white"
            >
              {{ activeIndex + 1 }} / {{ images.length }}
            </span>
          </template>
        </div>

        <ul v-if="images.length > 1" class="flex gap-2 overflow-x-auto pb-1" aria-label="Fotos">
          <li v-for="(image, index) in images" :key="image.id" class="shrink-0">
            <button
              type="button"
              class="relative block h-16 w-20 overflow-hidden rounded-lg border-2 bg-slate-100 transition"
              :class="
                index === activeIndex
                  ? 'border-slate-900'
                  : 'border-transparent opacity-70 hover:opacity-100'
              "
              :aria-label="`Ver foto ${index + 1}${image.isCover ? ' (capa)' : ''}`"
              :aria-current="index === activeIndex"
              @click="selectImage(index)"
            >
              <img :src="image.url" alt="" class="h-full w-full object-cover" />
            </button>
          </li>
        </ul>
      </div>

      <!-- Informações -->
      <div class="flex flex-col gap-4 lg:col-span-2">
        <div class="flex flex-wrap items-center gap-2">
          <Tag :value="statusMeta.label" :severity="statusMeta.severity" />
          <Tag :value="listing.category.name" severity="info" />
          <Tag :value="TYPE_LABEL[listing.type] ?? listing.type" severity="secondary" />
          <Tag
            :value="CONDITION_LABEL[listing.condition] ?? listing.condition"
            severity="secondary"
          />
        </div>

        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">{{ listing.title }}</h1>
          <p class="mt-2 text-3xl font-semibold text-slate-900">{{ priceLabel }}</p>
        </div>

        <p v-if="listing.location" class="text-sm font-medium text-slate-600">
          <i class="pi pi-map-marker mr-1.5 text-slate-400" />{{ listing.location }}
        </p>

        <div class="flex flex-col gap-2 sm:flex-row lg:flex-col">
          <Button
            v-if="isOwner"
            label="Editar anúncio"
            icon="pi pi-pencil"
            class="w-full"
            @click="editListing"
          />
          <Button
            v-else-if="!isAdminArea"
            label="Conversar com o anunciante"
            icon="pi pi-comments"
            class="w-full"
            @click="startChat"
          />
          <Button
            v-if="canDelete"
            label="Excluir anúncio"
            icon="pi pi-trash"
            severity="danger"
            outlined
            class="w-full"
            @click="confirmDelete"
          />
        </div>

        <Divider class="my-0!" />

        <section aria-labelledby="listing-description">
          <h2 id="listing-description" class="mb-1 text-sm font-semibold text-slate-900">
            Descrição
          </h2>
          <p v-if="listing.description" class="whitespace-pre-line text-slate-600">
            {{ listing.description }}
          </p>
          <p v-else class="italic text-slate-400">Sem descrição.</p>
        </section>

        <Divider class="my-0!" />

        <section aria-labelledby="listing-seller">
          <h2 id="listing-seller" class="mb-2 text-sm font-semibold text-slate-900">Anunciante</h2>
          <div class="flex items-center gap-3">
            <Avatar
              :image="listing.seller.avatarUrl ?? undefined"
              :label="
                listing.seller.avatarUrl ? undefined : listing.seller.name.charAt(0).toUpperCase()
              "
              shape="circle"
              size="large"
              class="shrink-0"
              :aria-label="listing.seller.name"
            />
            <div class="min-w-0">
              <p class="flex items-center gap-1.5 font-medium text-slate-900">
                <span class="truncate">{{ listing.seller.name }}</span>
                <i
                  v-if="listing.seller.isVerified"
                  class="pi pi-verified text-sky-500"
                  title="Usuário verificado"
                />
              </p>
              <p class="truncate text-xs text-slate-500">
                {{ listing.seller.course }} · {{ listing.seller.campus }}
              </p>
            </div>
          </div>
          <p v-if="listing.seller.bio" class="mt-3 text-sm text-slate-500">
            {{ listing.seller.bio }}
          </p>
        </section>

        <p class="text-xs text-slate-400">Publicado em {{ formatDate(listing.createdAt) }}</p>
      </div>
    </article>
  </section>
</template>
