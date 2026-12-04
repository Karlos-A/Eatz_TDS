import { test, describe, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { RestaurantService } from '../src/services/restaurant.service.js';
import { MenuItemService } from '../src/services/menuItem.service.js';
import { SubscriptionService } from '../src/services/subscription.service.js';
import { CloudinaryService } from '../src/services/cloudinary.service.js';
import { Restaurant } from '../src/models/restaurant.model.js';
import { MenuItem } from '../src/models/menuItem.model.js';

describe('Cloudinary Media Upload Rules', () => {
  afterEach(() => mock.restoreAll());

  test('RestaurantService.updateImage rechaza petición sin archivo', async () => {
    mock.method(SubscriptionService, 'assertActiveSubscription', async () => true);

    await assert.rejects(
      RestaurantService.updateImage('607f1f77bcf86cd799439012', '507f1f77bcf86cd799439011', undefined),
      (error: any) => error.status === 400 && error.code === 'VALIDATION_ERROR'
    );
  });

  test('RestaurantService.updateImage guarda URL de Cloudinary y elimina imagen anterior', async () => {
    const deletedIds: string[] = [];
    const mockRestaurant: any = {
      _id: '607f1f77bcf86cd799439012',
      ownerId: '507f1f77bcf86cd799439011',
      imagePublicId: 'eatz/restaurants/old_id',
      save: async function () { return this; }
    };

    mock.method(SubscriptionService, 'assertActiveSubscription', async () => true);
    mock.method(Restaurant, 'findOne', async () => mockRestaurant);
    mock.method(CloudinaryService, 'uploadBuffer', async () => ({
      url: 'https://res.cloudinary.com/demo/image/upload/new.webp',
      publicId: 'eatz/restaurants/new_id'
    }));
    mock.method(CloudinaryService, 'deleteImage', async (id: string) => { deletedIds.push(id); });

    const fakeFile = { buffer: Buffer.from('fake-img'), mimetype: 'image/webp' } as Express.Multer.File;
    const updated = await RestaurantService.updateImage(mockRestaurant._id, mockRestaurant.ownerId, fakeFile);

    assert.equal(updated.imageUrl, 'https://res.cloudinary.com/demo/image/upload/new.webp');
    assert.equal(updated.imagePublicId, 'eatz/restaurants/new_id');
    assert.deepEqual(deletedIds, ['eatz/restaurants/old_id']);
  });

  test('MenuItemService.updateImage rechaza si el dueño no es propietario del restaurante', async () => {
    mock.method(SubscriptionService, 'assertActiveSubscription', async () => true);
    mock.method(MenuItem, 'findById', async () => ({
      _id: '707f1f77bcf86cd799439013',
      restaurantId: '607f1f77bcf86cd799439012'
    }));
    mock.method(Restaurant, 'findOne', async () => null);

    const fakeFile = { buffer: Buffer.from('fake-img'), mimetype: 'image/png' } as Express.Multer.File;
    await assert.rejects(
      MenuItemService.updateImage('707f1f77bcf86cd799439013', '507f1f77bcf86cd799439011', fakeFile),
      (error: any) => error.status === 403 && error.code === 'FORBIDDEN'
    );
  });
});